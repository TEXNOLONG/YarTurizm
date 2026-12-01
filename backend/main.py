# backend/main.py
import os
import json
import secrets
from datetime import datetime, timedelta
from typing import Optional, List
from pathlib import Path

from fastapi import FastAPI, HTTPException, Depends, Request, Form, File, UploadFile
from fastapi.responses import HTMLResponse, RedirectResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from sqlalchemy import create_engine, Column, Integer, String, Float, Boolean, \
    DateTime, Text, ForeignKey, desc, func
from sqlalchemy.orm import declarative_base, sessionmaker, Session, relationship

from jose import JWTError, jwt
from PIL import Image

# ============================================================
# КОНФИГУРАЦИЯ
# ============================================================

BASE_DIR = Path(__file__).resolve().parent.parent

DATABASE_URL = f"sqlite:///{BASE_DIR}/rayon.db"

SECRET_KEY = os.getenv("SECRET_KEY", "super-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7

UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

STATIC_DIR = BASE_DIR / "static"
STATIC_DIR.mkdir(exist_ok=True)

TEMPLATES_DIR = BASE_DIR / "frontend"
TEMPLATES_DIR.mkdir(exist_ok=True)

print(f"📂 Корень проекта: {BASE_DIR}")
print(f"📂 Шаблоны: {TEMPLATES_DIR}")
print(f"📂 Статика: {STATIC_DIR}")

# ============================================================
# БАЗА ДАННЫХ
# ============================================================

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ============================================================
# МОДЕЛИ
# ============================================================

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    nickname = Column(String(50), unique=True, nullable=False)
    age_group = Column(String(5), nullable=False)
    role = Column(String(20), default="user")
    xp = Column(Integer, default=0)
    level = Column(Integer, default=1)
    faction = Column(String(50))
    avatar_url = Column(String(500))
    created_at = Column(DateTime, default=datetime.utcnow)

    quests = relationship("Quest", back_populates="author")
    sessions = relationship("QuestSession", back_populates="user")


class Team(Base):
    __tablename__ = "teams"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text)
    join_code = Column(String(20), unique=True, nullable=False)
    captain_id = Column(Integer, ForeignKey("users.id"))
    faction = Column(String(50))
    total_points = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    captain = relationship("User")


class TeamMember(Base):
    __tablename__ = "team_members"

    id = Column(Integer, primary_key=True, index=True)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    joined_at = Column(DateTime, default=datetime.utcnow)

    team = relationship("Team")
    user = relationship("User")


class Quest(Base):
    __tablename__ = "quests"

    id = Column(Integer, primary_key=True, index=True)
    author_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    district = Column(String(150), nullable=False)
    cover_image = Column(String(500))
    difficulty = Column(Integer, nullable=False)
    duration_min = Column(Integer, nullable=False)
    rules = Column(Text)
    status = Column(String(20), default="draft")
    rejection_reason = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

    author = relationship("User", back_populates="quests")
    checkpoints = relationship("Checkpoint", back_populates="quest",
                               order_by="Checkpoint.order_num",
                               cascade="all, delete-orphan")


class Checkpoint(Base):
    __tablename__ = "checkpoints"

    id = Column(Integer, primary_key=True, index=True)
    quest_id = Column(Integer, ForeignKey("quests.id"), nullable=False)
    name = Column(String(150), nullable=False)
    task = Column(Text, nullable=False)
    task_type = Column(String(20), nullable=False)
    order_num = Column(Integer, nullable=False)
    lat = Column(Float, default=0.0)
    lng = Column(Float, default=0.0)
    address = Column(Text, default="")  # ← ДОБАВЛЕНО поле для адреса
    time_bonus = Column(Integer, default=0)
    hint = Column(Text)
    safety_note = Column(Text)
    answer = Column(String(255))
    created_at = Column(DateTime, default=datetime.utcnow)

    quest = relationship("Quest", back_populates="checkpoints")
    quiz_options = relationship("QuizOption", back_populates="checkpoint",
                                cascade="all, delete-orphan")


class QuizOption(Base):
    __tablename__ = "quiz_options"

    id = Column(Integer, primary_key=True, index=True)
    checkpoint_id = Column(Integer, ForeignKey("checkpoints.id"), nullable=False)
    text = Column(String(500), nullable=False)
    is_correct = Column(Boolean, default=False)

    checkpoint = relationship("Checkpoint", back_populates="quiz_options")


class QuestSession(Base):
    __tablename__ = "quest_sessions"

    id = Column(Integer, primary_key=True, index=True)
    quest_id = Column(Integer, ForeignKey("quests.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"))
    team_id = Column(Integer, ForeignKey("teams.id"))
    status = Column(String(20), default="started")
    started_at = Column(DateTime, default=datetime.utcnow)
    finished_at = Column(DateTime)
    current_checkpoint_num = Column(Integer, default=1)
    score = Column(Integer, default=0)

    quest = relationship("Quest")
    user = relationship("User", back_populates="sessions")


class CheckpointResult(Base):
    __tablename__ = "checkpoint_results"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("quest_sessions.id"), nullable=False)
    checkpoint_id = Column(Integer, ForeignKey("checkpoints.id"), nullable=False)
    answer = Column(Text)
    is_correct = Column(Boolean, default=False)
    photo_url = Column(String(500))
    answered_at = Column(DateTime, default=datetime.utcnow)


class Achievement(Base):
    __tablename__ = "achievements"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=False)
    icon = Column(String(50), nullable=False)
    category = Column(String(50))


class UserAchievement(Base):
    __tablename__ = "user_achievements"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    achievement_id = Column(Integer, ForeignKey("achievements.id"), nullable=False)
    unlocked_at = Column(DateTime, default=datetime.utcnow)


class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    quest_id = Column(Integer, ForeignKey("quests.id"), nullable=False)
    reporter_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    reason = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    resolved = Column(Boolean, default=False)


# ============================================================
# PASSWORD HASHING
# ============================================================

import bcrypt


def verify_password(plain_password, hashed_password):
    password_bytes = plain_password.encode('utf-8')[:72]
    hash_bytes = hashed_password.encode('utf-8')
    return bcrypt.checkpw(password_bytes, hash_bytes)


def get_password_hash(password):
    password_bytes = password.encode('utf-8')[:72]
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password_bytes, salt).decode('utf-8')


# ============================================================
# JWT
# ============================================================

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(request: Request, db: Session = Depends(get_db)):
    token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401)
    except JWTError:
        raise HTTPException(status_code=401)

    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None:
        raise HTTPException(status_code=401)
    return user


def get_optional_user(request: Request, db: Session = Depends(get_db)):
    try:
        return get_current_user(request, db)
    except:
        return None


# ============================================================
# SEED
# ============================================================

def seed_database():
    db = SessionLocal()
    try:
        if db.query(User).count() > 0:
            print("📊 Данные уже есть в базе")
            return

        print("🌱 Заполняем базу тестовыми данными...")

        # Достижения
        achievements = [
            Achievement(id=1, name="Новичок", description="Завершить первый квест", icon="🌱", category="exploration"),
            Achievement(id=2, name="Исследователь", description="Завершить 5 квестов", icon="🔍",
                        category="exploration"),
            Achievement(id=3, name="Следопыт", description="Завершить 10 квестов и создать 3 своих", icon="🗺️",
                        category="exploration"),
            Achievement(id=4, name="Легенда", description="Войти в топ-3 рейтинга", icon="👑", category="exploration"),
            Achievement(id=5, name="Спринтер", description="Завершить квест быстрее эталонного времени", icon="⚡",
                        category="speed"),
            Achievement(id=6, name="Без подсказок", description="Пройти квест, не использовав подсказки", icon="🧠",
                        category="speed"),
            Achievement(id=7, name="Командный игрок", description="Пройти 3 квеста в команде", icon="🤝",
                        category="social"),
            Achievement(id=8, name="Творец", description="Создать 3 опубликованных квеста", icon="🎨",
                        category="social"),
        ]
        db.add_all(achievements)
        db.flush()

        # Пользователи
        users_data = [
            {"email": "admin@admin.ru", "password": "techostrelka2026", "nickname": "Админ",
             "age_group": "16-17", "role": "moderator", "faction": "ЦАО", "xp": 9999, "level": 99},
            {"email": "moderator@rayon.ru", "password": "demo123", "nickname": "Модератор",
             "age_group": "16-17", "role": "moderator", "faction": "ЦАО", "xp": 5000, "level": 8},
            {"email": "player1@rayon.ru", "password": "pass123", "nickname": "Исследователь",
             "age_group": "14-15", "role": "user", "faction": "САО", "xp": 1200, "level": 3},
            {"email": "player2@rayon.ru", "password": "pass123", "nickname": "Следопыт",
             "age_group": "16-17", "role": "user", "faction": "ЮЗАО", "xp": 800, "level": 2},
            {"email": "author@rayon.ru", "password": "pass123", "nickname": "Архитектор",
             "age_group": "16-17", "role": "user", "faction": "ВАО", "xp": 3000, "level": 5},
        ]

        users = []
        for u in users_data:
            user = User(
                email=u["email"],
                password_hash=get_password_hash(u["password"]),
                nickname=u["nickname"],
                age_group=u["age_group"],
                role=u["role"],
                faction=u["faction"],
                xp=u["xp"],
                level=u["level"]
            )
            db.add(user)
            users.append(user)
        db.flush()

        # Тестовый квест
        quest = Quest(
            author_id=users[3].id,
            title="Тайны старого парка",
            description="Исследуй старинный парк и разгадай его секреты. Тебя ждут загадки, спрятанные среди вековых деревьев.",
            district="САО",
            difficulty=2,
            duration_min=60,
            rules="Будь внимателен на дорожках. Не сходи с тропинок. Фотографируй находки!",
            status="published"
        )
        db.add(quest)
        db.flush()

        # Чекпоинты
        checkpoints = [
            Checkpoint(quest_id=quest.id, name="Главные ворота",
                       task="Найди год основания парка на табличке у входа.",
                       task_type="code_word", order_num=1,
                       lat=55.793, lng=37.538, address="Москва, Главные ворота парка",
                       hint="Посмотри наверх, над аркой",
                       safety_note="Осторожно, скользкие ступени",
                       answer="1856"),
            Checkpoint(quest_id=quest.id, name="Старый дуб",
                       task="Сколько обхватов нужно, чтобы обнять этот дуб?",
                       task_type="quiz", order_num=2,
                       lat=55.794, lng=37.539, address="Москва, Старый дуб в парке",
                       hint="Один обхват — это примерно 1.5 метра",
                       answer="3"),
            Checkpoint(quest_id=quest.id, name="Пруд желаний",
                       task="Сфотографируй отражение неба в пруду",
                       task_type="photo", order_num=3,
                       lat=55.795, lng=37.540, address="Москва, Пруд желаний",
                       hint="Лучшее отражение видно с мостика",
                       safety_note="Не подходи близко к воде"),
        ]
        db.add_all(checkpoints)
        db.flush()

        # Варианты викторины
        quiz_options = [
            QuizOption(checkpoint_id=checkpoints[1].id, text="2 обхвата", is_correct=False),
            QuizOption(checkpoint_id=checkpoints[1].id, text="3 обхвата", is_correct=True),
            QuizOption(checkpoint_id=checkpoints[1].id, text="5 обхватов", is_correct=False),
            QuizOption(checkpoint_id=checkpoints[1].id, text="1 обхват", is_correct=False),
        ]
        db.add_all(quiz_options)

        db.commit()
        print("✅ Тестовые данные загружены!")
        print("""
📋 ДЕМО-АККАУНТЫ:
   Модератор:      moderator@rayon.ru / demo123
   Игрок 1:        player1@rayon.ru / pass123
   Игрок 2:        player2@rayon.ru / pass123
   Автор квестов:  author@rayon.ru / pass123
        """)

    except Exception as e:
        print(f"❌ Ошибка при заполнении: {e}")
        import traceback
        traceback.print_exc()
        db.rollback()
    finally:
        db.close()


# ============================================================
# ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
# ============================================================

def get_user_achievements(user_id: int, db: Session):
    return {ua.achievement_id for ua in db.query(UserAchievement).filter(UserAchievement.user_id == user_id).all()}


def check_achievements(user_id: int, db: Session):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return

    completed = db.query(QuestSession).filter(
        QuestSession.user_id == user_id,
        QuestSession.status == "completed"
    ).count()

    created = db.query(Quest).filter(
        Quest.author_id == user_id,
        Quest.status == "published"
    ).count()

    existing = get_user_achievements(user_id, db)

    checks = {
        1: completed >= 1,
        2: completed >= 5,
        3: completed >= 10 and created >= 3,
        8: created >= 3,
    }

    for ach_id, condition in checks.items():
        if condition and ach_id not in existing:
            db.add(UserAchievement(user_id=user_id, achievement_id=ach_id))

    db.commit()


# ============================================================
# FASTAPI APP
# ============================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    print("✅ Таблицы созданы")
    seed_database()
    yield
    print("👋 Завершение работы")


app = FastAPI(
    title="РайON - Городская RPG",
    lifespan=lifespan
)

if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
    print(f"✅ Статика подключена: {STATIC_DIR}")

if UPLOAD_DIR.exists():
    app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

templates = Jinja2Templates(directory=str(TEMPLATES_DIR))
templates.env.auto_reload = True  # ← ДОБАВЛЕНО: авто-перезагрузка шаблонов
print(f"✅ Шаблоны загружены: {TEMPLATES_DIR}")


# ============================================================
# РОУТЫ - AUTH
# ============================================================

@app.get("/login", response_class=HTMLResponse)
async def login_page(request: Request):
    return templates.TemplateResponse("login.html", {
        "request": request, "user": None,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


@app.post("/login")
async def login(
        request: Request, email: str = Form(...), password: str = Form(...),
        db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(password, user.password_hash):
        return templates.TemplateResponse("login.html", {
            "request": request, "user": None,
            "error": "Неверный email или пароль",
            "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
        })

    access_token = create_access_token(data={"sub": str(user.id)})
    response = RedirectResponse(url="/", status_code=302)
    response.set_cookie(key="access_token", value=access_token, httponly=True)
    return response


@app.get("/register", response_class=HTMLResponse)
async def register_page(request: Request):
    return templates.TemplateResponse("register.html", {
        "request": request, "user": None,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


@app.post("/register")
async def register(
        request: Request, email: str = Form(...), password: str = Form(...),
        nickname: str = Form(...), age_group: str = Form(...), faction: str = Form(...),
        db: Session = Depends(get_db)
):
    if db.query(User).filter(User.email == email).first():
        return templates.TemplateResponse("register.html", {
            "request": request, "user": None, "error": "Email уже занят",
            "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
        })

    if db.query(User).filter(User.nickname == nickname).first():
        return templates.TemplateResponse("register.html", {
            "request": request, "user": None, "error": "Никнейм уже занят",
            "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
        })

    user = User(
        email=email, password_hash=get_password_hash(password),
        nickname=nickname, age_group=age_group, faction=faction
    )
    db.add(user)
    db.commit()

    access_token = create_access_token(data={"sub": str(user.id)})
    response = RedirectResponse(url="/", status_code=302)
    response.set_cookie(key="access_token", value=access_token, httponly=True)
    return response


@app.get("/logout")
async def logout():
    response = RedirectResponse(url="/")
    response.delete_cookie("access_token")
    return response


# ============================================================
# РОУТЫ - QUESTS
# ============================================================

@app.get("/", response_class=HTMLResponse)
@app.get("/quests", response_class=HTMLResponse)
async def quests_list(
        request: Request, page: int = 1,
        difficulty: Optional[int] = None, district: Optional[str] = None,
        db: Session = Depends(get_db)
):
    user = get_optional_user(request, db)
    query = db.query(Quest).filter(Quest.status == "published")
    if difficulty: query = query.filter(Quest.difficulty == difficulty)
    if district: query = query.filter(Quest.district.ilike(f"%{district}%"))

    total = query.count()
    quests = query.order_by(desc(Quest.created_at)).offset((page - 1) * 10).limit(10).all()

    return templates.TemplateResponse("index.html", {
        "request": request, "user": user, "quests": quests,
        "page": page, "total_pages": max(1, (total + 9) // 10),
        "difficulty": difficulty, "district": district,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


@app.get("/quests/create", response_class=HTMLResponse)
async def quest_create_page(request: Request, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    return templates.TemplateResponse("quest_create.html", {
        "request": request, "user": user,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


@app.post("/quests/create")
async def quest_create(
        request: Request, title: str = Form(...), description: str = Form(...),
        district: str = Form(...), difficulty: int = Form(...),
        duration_min: int = Form(...), rules: str = Form(None),
        cover_image: UploadFile = File(None), db: Session = Depends(get_db)
):
    user = get_current_user(request, db)
    cover_path = None

    if cover_image and cover_image.filename:
        filename = f"quest_{user.id}_{datetime.utcnow().timestamp():.0f}.jpg"
        filepath = UPLOAD_DIR / filename
        content = await cover_image.read()
        with open(filepath, "wb") as f:
            f.write(content)
        try:
            img = Image.open(filepath)
            img.thumbnail((800, 800))
            img.save(filepath)
        except:
            pass
        cover_path = f"/uploads/{filename}"

    quest = Quest(
        author_id=user.id, title=title, description=description,
        district=district, difficulty=difficulty, duration_min=duration_min,
        rules=rules, cover_image=cover_path, status="draft"
    )
    db.add(quest)
    db.commit()
    return RedirectResponse(url=f"/quests/{quest.id}/checkpoints/add", status_code=302)


@app.get("/quests/{quest_id}", response_class=HTMLResponse)
async def quest_detail(request: Request, quest_id: int, db: Session = Depends(get_db)):
    user = get_optional_user(request, db)
    quest = db.query(Quest).filter(Quest.id == quest_id).first()
    if not quest:
        raise HTTPException(status_code=404)

    # Преобразуем чекпоинты в список словарей для JSON
    checkpoints_json = []
    for cp in quest.checkpoints:
        checkpoints_json.append({
            "id": cp.id,
            "name": cp.name,
            "task": cp.task,
            "task_type": cp.task_type,
            "order_num": cp.order_num,
            "lat": cp.lat,
            "lng": cp.lng,
            "address": cp.address,
            "hint": cp.hint,
            "safety_note": cp.safety_note
        })

    return templates.TemplateResponse("quest_detail.html", {
        "request": request,
        "user": user,
        "quest": quest,
        "checkpoints": quest.checkpoints,
        "checkpoints_json": checkpoints_json,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


@app.get("/quests/{quest_id}/checkpoints/add", response_class=HTMLResponse)
async def add_checkpoints_page(request: Request, quest_id: int, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    quest = db.query(Quest).filter(Quest.id == quest_id, Quest.author_id == user.id).first()
    if not quest:
        raise HTTPException(status_code=404)

    return templates.TemplateResponse("quest_create.html", {
        "request": request, "user": user, "quest": quest, "edit_mode": True,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


@app.post("/quests/{quest_id}/checkpoints/add")
async def save_checkpoints(request: Request, quest_id: int, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    quest = db.query(Quest).filter(Quest.id == quest_id, Quest.author_id == user.id).first()
    if not quest:
        raise HTTPException(status_code=404)

    form_data = await request.form()
    db.query(Checkpoint).filter(Checkpoint.quest_id == quest_id).delete()

    i = 0
    while f"cp_name_{i}" in form_data:
        # Используем только адрес, координаты ставим 0
        cp = Checkpoint(
            quest_id=quest_id,
            name=form_data.get(f"cp_name_{i}"),
            task=form_data.get(f"cp_task_{i}"),
            task_type=form_data.get(f"cp_type_{i}"),
            order_num=i + 1,
            lat=0.0,
            lng=0.0,
            address=form_data.get(f"cp_address_{i}", ""),
            hint=form_data.get(f"cp_hint_{i}"),
            safety_note=form_data.get(f"cp_safety_{i}"),
            answer=form_data.get(f"cp_answer_{i}")
        )
        db.add(cp)
        db.flush()

        if cp.task_type == "quiz":
            j = 0
            while f"quiz_option_{i}_{j}" in form_data:
                db.add(QuizOption(
                    checkpoint_id=cp.id,
                    text=form_data.get(f"quiz_option_{i}_{j}"),
                    is_correct=form_data.get(f"quiz_correct_{i}") == str(j)
                ))
                j += 1
        i += 1

    if "submit" in form_data:
        quest.status = "moderation"

    db.commit()
    return RedirectResponse(url=f"/quests/{quest_id}", status_code=302)


@app.post("/quests/{quest_id}/submit")
async def submit_for_moderation(request: Request, quest_id: int, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    quest = db.query(Quest).filter(Quest.id == quest_id, Quest.author_id == user.id).first()
    if not quest:
        raise HTTPException(status_code=404)
    quest.status = "moderation"
    db.commit()
    return RedirectResponse(url=f"/quests/{quest_id}", status_code=302)


# ============================================================
# РОУТЫ - PLAY
# ============================================================

@app.get("/quests/{quest_id}/play", response_class=HTMLResponse)
async def play_quest(request: Request, quest_id: int, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    quest = db.query(Quest).filter(Quest.id == quest_id, Quest.status == "published").first()
    if not quest:
        raise HTTPException(status_code=404)

    session = db.query(QuestSession).filter(
        QuestSession.quest_id == quest_id,
        QuestSession.user_id == user.id,
        QuestSession.status.in_(["started", "in_progress"])
    ).first()

    if not session:
        session = QuestSession(quest_id=quest_id, user_id=user.id, status="started")
        db.add(session)
        db.commit()

    # Преобразуем чекпоинты в JSON
    checkpoints_json = []
    for cp in quest.checkpoints:
        checkpoints_json.append({
            "id": cp.id,
            "name": cp.name,
            "task": cp.task,
            "task_type": cp.task_type,
            "order_num": cp.order_num,
            "lat": cp.lat,
            "lng": cp.lng,
            "address": cp.address,
            "hint": cp.hint,
            "safety_note": cp.safety_note
        })

    return templates.TemplateResponse("quest_play.html", {
        "request": request, "user": user, "quest": quest,
        "session": session,
        "checkpoints": quest.checkpoints,
        "checkpoints_json": checkpoints_json,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


@app.post("/api/sessions/{session_id}/start")
async def start_session(request: Request, session_id: int, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    session = db.query(QuestSession).filter(
        QuestSession.id == session_id, QuestSession.user_id == user.id
    ).first()

    if not session:
        raise HTTPException(status_code=404)

    session.status = "in_progress"
    session.started_at = datetime.utcnow()
    db.commit()
    return JSONResponse({"status": "ok"})


@app.get("/api/geocode")
async def geocode_address(address: str):
    """Преобразует адрес в координаты через API Яндекс.Карт"""
    import httpx

    api_key = os.getenv("YANDEX_MAPS_API_KEY", "")
    if not api_key:
        raise HTTPException(status_code=400, detail="API ключ не настроен")

    url = "https://geocode-maps.yandex.ru/1.x/"
    params = {
        "apikey": api_key,
        "geocode": address,
        "format": "json",
        "results": 1
    }

    async with httpx.AsyncClient() as client:
        response = await client.get(url, params=params)
        data = response.json()

    try:
        geo_object = data["response"]["GeoObjectCollection"]["featureMember"][0]["GeoObject"]
        coords = geo_object["Point"]["pos"].split()
        return JSONResponse({
            "address": geo_object["name"],
            "lat": float(coords[1]),
            "lng": float(coords[0]),
            "description": geo_object.get("description", "")
        })
    except (KeyError, IndexError):
        raise HTTPException(status_code=404, detail="Адрес не найден")


@app.post("/api/sessions/{session_id}/answer")
async def submit_answer(request: Request, session_id: int, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    form_data = await request.form()
    answer = form_data.get("answer", "")

    session = db.query(QuestSession).filter(
        QuestSession.id == session_id, QuestSession.user_id == user.id
    ).first()

    if not session:
        raise HTTPException(status_code=404)

    checkpoint = db.query(Checkpoint).filter(
        Checkpoint.quest_id == session.quest_id,
        Checkpoint.order_num == session.current_checkpoint_num
    ).first()

    if not checkpoint:
        return JSONResponse({"correct": False, "error": "Чекпоинт не найден"})

    is_correct = False
    if checkpoint.task_type == "code_word":
        is_correct = checkpoint.answer and checkpoint.answer.lower().strip() == answer.lower().strip()
    elif checkpoint.task_type == "quiz":
        is_correct = checkpoint.answer and checkpoint.answer == answer

    db.add(CheckpointResult(
        session_id=session_id, checkpoint_id=checkpoint.id,
        answer=answer, is_correct=is_correct
    ))

    if is_correct:
        session.score += 100
        session.current_checkpoint_num += 1

        total = db.query(Checkpoint).filter(Checkpoint.quest_id == session.quest_id).count()

        if session.current_checkpoint_num > total:
            session.status = "completed"
            session.finished_at = datetime.utcnow()
            session.score += 200

            user_obj = db.query(User).filter(User.id == user.id).first()
            if user_obj:
                user_obj.xp += session.score
                user_obj.level = (user_obj.xp // 1000) + 1

            check_achievements(user.id, db)

    db.commit()

    return JSONResponse({
        "correct": is_correct,
        "next_checkpoint": session.current_checkpoint_num if is_correct else None,
        "score": session.score,
        "completed": session.status == "completed"
    })


@app.post("/api/sessions/{session_id}/hint")
async def get_hint(request: Request, session_id: int, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    session = db.query(QuestSession).filter(
        QuestSession.id == session_id, QuestSession.user_id == user.id
    ).first()

    if not session:
        raise HTTPException(status_code=404)

    checkpoint = db.query(Checkpoint).filter(
        Checkpoint.quest_id == session.quest_id,
        Checkpoint.order_num == session.current_checkpoint_num
    ).first()

    return JSONResponse({"hint": checkpoint.hint if checkpoint else "Подсказка недоступна"})


@app.post("/api/sessions/{session_id}/abandon")
async def abandon_session(request: Request, session_id: int, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    session = db.query(QuestSession).filter(
        QuestSession.id == session_id, QuestSession.user_id == user.id
    ).first()

    if session:
        session.status = "abandoned"
        session.finished_at = datetime.utcnow()
        db.commit()

    return JSONResponse({"status": "ok"})


# ============================================================
# РОУТЫ - TEAMS
# ============================================================

@app.get("/teams/create", response_class=HTMLResponse)
async def team_create_page(request: Request, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    return templates.TemplateResponse("team_create.html", {
        "request": request, "user": user,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


@app.post("/teams/create")
async def team_create(
        request: Request, name: str = Form(...),
        description: str = Form(None), faction: str = Form(...),
        db: Session = Depends(get_db)
):
    user = get_current_user(request, db)
    join_code = secrets.token_hex(4).upper()

    team = Team(
        name=name, description=description,
        join_code=join_code, captain_id=user.id, faction=faction
    )
    db.add(team)
    db.commit()

    db.add(TeamMember(team_id=team.id, user_id=user.id))
    db.commit()

    return RedirectResponse(url=f"/teams/{team.id}", status_code=302)


@app.post("/teams/join")
async def team_join(request: Request, join_code: str = Form(...), db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    team = db.query(Team).filter(Team.join_code == join_code).first()

    if not team:
        raise HTTPException(status_code=404, detail="Команда не найдена")

    existing = db.query(TeamMember).filter(
        TeamMember.team_id == team.id, TeamMember.user_id == user.id
    ).first()

    if not existing:
        db.add(TeamMember(team_id=team.id, user_id=user.id))
        db.commit()

    return RedirectResponse(url=f"/teams/{team.id}", status_code=302)


@app.get("/teams/{team_id}", response_class=HTMLResponse)
async def team_detail(request: Request, team_id: int, db: Session = Depends(get_db)):
    user = get_optional_user(request, db)
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404)

    members = db.query(User).join(TeamMember).filter(TeamMember.team_id == team_id).all()

    return templates.TemplateResponse("team_detail.html", {
        "request": request, "user": user, "team": team, "members": members,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


# ============================================================
# РОУТЫ - RATING
# ============================================================

@app.get("/rating", response_class=HTMLResponse)
async def rating_page(request: Request, db: Session = Depends(get_db)):
    user = get_optional_user(request, db)
    players = db.query(User).order_by(desc(User.xp)).limit(20).all()
    teams = db.query(Team).order_by(desc(Team.total_points)).limit(20).all()

    return templates.TemplateResponse("rating.html", {
        "request": request, "user": user, "players": players, "teams": teams,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


# ============================================================
# РОУТЫ - ACHIEVEMENTS & PROFILE
# ============================================================

@app.get("/achievements", response_class=HTMLResponse)
async def achievements_page(request: Request, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    all_achievements = db.query(Achievement).all()
    unlocked = get_user_achievements(user.id, db)

    return templates.TemplateResponse("achievements.html", {
        "request": request, "user": user,
        "achievements": all_achievements, "unlocked": unlocked,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


@app.get("/profile", response_class=HTMLResponse)
async def profile_page(request: Request, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    my_quests = db.query(Quest).filter(Quest.author_id == user.id).all()
    my_sessions = db.query(QuestSession).filter(QuestSession.user_id == user.id).all()
    my_teams = db.query(Team).join(TeamMember).filter(TeamMember.user_id == user.id).all()

    return templates.TemplateResponse("profile.html", {
        "request": request, "user": user,
        "quests": my_quests, "sessions": my_sessions, "teams": my_teams,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


# ============================================================
# РОУТЫ - MODERATION
# ============================================================

@app.get("/moderation", response_class=HTMLResponse)
async def moderation_page(request: Request, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    if user.role != "moderator":
        raise HTTPException(status_code=403, detail="Доступ запрещён")

    pending_quests = db.query(Quest).filter(Quest.status == "moderation").all()

    return templates.TemplateResponse("moderator.html", {
        "request": request, "user": user, "quests": pending_quests,
        "yandex_api_key": os.getenv("YANDEX_MAPS_API_KEY", "")
    })


@app.post("/api/moderation/{quest_id}/approve")
async def approve_quest(request: Request, quest_id: int, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    if user.role != "moderator":
        raise HTTPException(status_code=403)

    quest = db.query(Quest).filter(Quest.id == quest_id).first()
    if quest:
        quest.status = "published"
        db.commit()

    return JSONResponse({"status": "ok"})


@app.post("/api/moderation/{quest_id}/reject")
async def reject_quest(request: Request, quest_id: int, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    if user.role != "moderator":
        raise HTTPException(status_code=403)

    form_data = await request.form()
    reason = form_data.get("reason", "")

    quest = db.query(Quest).filter(Quest.id == quest_id).first()
    if quest:
        quest.status = "rejected"
        quest.rejection_reason = reason
        db.commit()

    return JSONResponse({"status": "ok"})


@app.post("/api/reports")
async def report_quest(request: Request, db: Session = Depends(get_db)):
    user = get_current_user(request, db)
    form_data = await request.form()

    db.add(Report(
        quest_id=int(form_data.get("quest_id", 0)),
        reporter_id=user.id,
        reason=form_data.get("reason", "")
    ))
    db.commit()

    return JSONResponse({"status": "ok"})


# ============================================================
# API ДЛЯ КАРТЫ
# ============================================================

@app.get("/api/quests/geo")
async def quests_geo(
        lat: Optional[float] = None, lng: Optional[float] = None,
        radius: Optional[float] = 5.0, db: Session = Depends(get_db)
):
    from math import radians, sin, cos, sqrt, atan2

    def haversine(lat1, lon1, lat2, lon2):
        R = 6371
        dlat = radians(lat2 - lat1)
        dlon = radians(lon2 - lon1)
        a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2) ** 2
        c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return R * c

    all_quests = db.query(Quest).filter(Quest.status == "published").all()

    nearby = []
    for quest in all_quests:
        if quest.checkpoints:
            first_cp = quest.checkpoints[0]
            if lat and lng:
                distance = haversine(lat, lng, first_cp.lat, first_cp.lng)
                if distance <= radius:
                    nearby.append({
                        "id": quest.id, "title": quest.title,
                        "district": quest.district, "difficulty": quest.difficulty,
                        "distance": round(distance, 1),
                        "start_lat": first_cp.lat, "start_lng": first_cp.lng
                    })
            else:
                nearby.append({
                    "id": quest.id, "title": quest.title,
                    "district": quest.district, "difficulty": quest.difficulty,
                    "start_lat": first_cp.lat, "start_lng": first_cp.lng
                })

    return JSONResponse(nearby)


@app.get("/api/quests")
async def api_quests(page: int = 1, db: Session = Depends(get_db)):
    quests = db.query(Quest).filter(Quest.status == "published") \
        .order_by(desc(Quest.created_at)) \
        .offset((page - 1) * 10).limit(10).all()

    return JSONResponse([{
        "id": q.id, "title": q.title,
        "description": q.description[:100],
        "district": q.district, "difficulty": q.difficulty,
        "duration_min": q.duration_min, "cover_image": q.cover_image
    } for q in quests])


# ============================================================
# ЗАПУСК
# ============================================================

if __name__ == "__main__":
    import uvicorn

    print("=" * 60)
    print("🚀 РайON - Городская RPG")
    print("=" * 60)
    print(f"📂 База данных: {BASE_DIR / 'rayon.db'}")
    print(f"🌐 Сайт: http://localhost:8000")
    print("=" * 60)
    uvicorn.run(app, host="0.0.0.0", port=8000)