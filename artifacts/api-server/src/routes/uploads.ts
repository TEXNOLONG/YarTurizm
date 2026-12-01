import { Router, Request, Response } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { requireAuth } from "../lib/auth.js";

const UPLOAD_DIR = path.join(process.cwd(), "artifacts", "api-server", "uploads");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_AUDIO_MIME = new Set(["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"]);
const ALLOWED_VIDEO_MIME = new Set(["video/webm", "video/mp4", "video/ogg", "video/quicktime"]);
const MAX_SIZE = 5 * 1024 * 1024;
const MAX_AUDIO_SIZE = 25 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;

const MIME_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "audio/webm": ".webm",
  "audio/ogg": ".ogg",
  "audio/mp4": ".m4a",
  "audio/mpeg": ".mp3",
  "audio/wav": ".wav",
  "video/webm": ".webm",
  "video/mp4": ".mp4",
  "video/ogg": ".ogv",
  "video/quicktime": ".mov",
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = MIME_EXT[file.mimetype] ?? ".bin";
    const random = Math.random().toString(36).slice(2, 10);
    cb(null, `${Date.now()}-${random}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_SIZE },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      cb(new Error("Допустимы только JPG, PNG или WEBP до 5 МБ"));
      return;
    }
    cb(null, true);
  },
});

const audioUpload = multer({
  storage,
  limits: { fileSize: MAX_AUDIO_SIZE },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_AUDIO_MIME.has(file.mimetype)) {
      cb(new Error("Допустимы только аудио-файлы (WebM, OGG, MP4, WAV)"));
      return;
    }
    cb(null, true);
  },
});

const videoUpload = multer({
  storage,
  limits: { fileSize: MAX_VIDEO_SIZE },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_VIDEO_MIME.has(file.mimetype)) {
      cb(new Error("Допустимы только видео-файлы (WebM, MP4, OGG)"));
      return;
    }
    cb(null, true);
  },
});

const router: Router = Router();

router.post(
  "/uploads/image",
  requireAuth,
  (req: Request, res: Response, next) => {
    upload.single("file")(req, res, (err: any) => {
      if (err) {
        const message =
          err?.code === "LIMIT_FILE_SIZE"
            ? "Файл слишком большой (максимум 5 МБ)"
            : err?.message ?? "Не удалось загрузить файл";
        res.status(400).json({ error: "upload_failed", message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: "no_file", message: "Файл не передан" });
        return;
      }
      const url = `/api/uploads/files/${req.file.filename}`;
      res.json({
        url,
        filename: req.file.filename,
        size: req.file.size,
        mimetype: req.file.mimetype,
      });
    });
  },
);

router.post(
  "/uploads/audio",
  requireAuth,
  (req: Request, res: Response) => {
    audioUpload.single("file")(req, res, (err: any) => {
      if (err) {
        const message =
          err?.code === "LIMIT_FILE_SIZE"
            ? "Файл слишком большой (максимум 25 МБ)"
            : err?.message ?? "Не удалось загрузить файл";
        res.status(400).json({ error: "upload_failed", message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: "no_file", message: "Файл не передан" });
        return;
      }
      const url = `/api/uploads/files/${req.file.filename}`;
      res.json({ url, filename: req.file.filename, size: req.file.size, mimetype: req.file.mimetype });
    });
  },
);

router.post(
  "/uploads/video",
  requireAuth,
  (req: Request, res: Response) => {
    videoUpload.single("file")(req, res, (err: any) => {
      if (err) {
        const message =
          err?.code === "LIMIT_FILE_SIZE"
            ? "Файл слишком большой (максимум 50 МБ)"
            : err?.message ?? "Не удалось загрузить видео";
        res.status(400).json({ error: "upload_failed", message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: "no_file", message: "Файл не передан" });
        return;
      }
      const url = `/api/uploads/files/${req.file.filename}`;
      res.json({ url, filename: req.file.filename, size: req.file.size, mimetype: req.file.mimetype });
    });
  },
);

router.get("/uploads/files/:name", (req: Request, res: Response): void => {
  const name = String(req.params.name);
  if (!/^[\w.-]+$/.test(name)) {
    res.status(400).end();
    return;
  }
  const filePath = path.join(UPLOAD_DIR, name);
  if (!filePath.startsWith(UPLOAD_DIR) || !fs.existsSync(filePath)) {
    res.status(404).end();
    return;
  }
  res.sendFile(filePath);
});

export default router;
