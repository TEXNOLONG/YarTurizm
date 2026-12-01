import React, { useState } from 'react';
import { 
  ChevronLeft, 
  Settings, 
  MapPin, 
  Home, 
  Map as MapIcon, 
  Plus, 
  MessageCircle, 
  User, 
  Award, 
  Flame, 
  CheckCircle 
} from 'lucide-react';

export default function Profile() {
  const [activeTab, setActiveTab] = useState('Активность');

  return (
    <div className="w-full h-[100dvh] sm:h-[844px] max-w-[390px] bg-[#0d0d14] text-slate-200 font-sans flex flex-col relative sm:mx-auto sm:my-10 shadow-2xl sm:rounded-[40px] sm:border sm:border-white/10 overflow-hidden">
      
      {/* Background gradients */}
      <div className="absolute top-0 left-0 w-full h-[400px] bg-gradient-to-b from-[#84cc16]/15 via-[#c026d3]/5 to-transparent pointer-events-none" />
      <div className="absolute top-20 right-0 w-64 h-64 bg-[#c026d3]/10 rounded-full blur-[80px] pointer-events-none" />
      <div className="absolute top-40 left-0 w-64 h-64 bg-[#84cc16]/10 rounded-full blur-[80px] pointer-events-none" />

      {/* Top Nav */}
      <div className="flex items-center justify-between px-5 pt-14 pb-2 z-10 relative">
        <button className="w-10 h-10 flex items-center justify-center rounded-full bg-white/5 backdrop-blur-md border border-white/10 text-white hover:bg-white/10 transition">
          <ChevronLeft size={20} />
        </button>
        <span className="font-semibold text-lg text-white">Профиль</span>
        <button className="w-10 h-10 flex items-center justify-center rounded-full bg-white/5 backdrop-blur-md border border-white/10 text-white hover:bg-white/10 transition">
          <Settings size={20} />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto z-10 relative pb-28 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
        
        {/* Hero */}
        <div className="flex flex-col items-center px-5 mt-4">
          <div className="relative">
            <div className="w-[88px] h-[88px] rounded-full p-[2px] bg-gradient-to-br from-[#84cc16] via-[#84cc16] to-[#c026d3] shadow-[0_0_25px_rgba(132,204,22,0.25)]">
              <div className="w-full h-full rounded-full bg-[#1a1a2e] flex items-center justify-center border-[3px] border-[#0d0d14] overflow-hidden">
                <span className="text-[28px] font-bold text-white tracking-widest pl-1">АН</span>
              </div>
            </div>
            <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#1a1a2e] border-2 border-[#0d0d14] flex items-center justify-center text-[15px] shadow-lg">
              🦊
            </div>
          </div>
          
          <h1 className="mt-4 text-2xl font-bold text-white tracking-tight">@alex_hunter</h1>
          <div className="flex items-center gap-1.5 mt-1.5 text-slate-400 text-sm">
            <MapPin size={14} className="text-slate-500" />
            <span>Ярославль</span>
          </div>
          
          <div className="mt-4 px-4 py-1.5 rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 text-[#84cc16] text-[13px] font-semibold tracking-wide shadow-[0_0_15px_rgba(132,204,22,0.15)] flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#84cc16] animate-pulse"></span>
            Исследователь
          </div>
        </div>

        {/* Stats */}
        <div className="flex px-5 mt-8 gap-2.5">
          {[
            { label: 'XP', value: '4 200' },
            { label: 'Квестов', value: '13' },
            { label: 'Создано', value: '2' },
            { label: 'Ачивок', value: '7' },
          ].map(stat => (
            <div key={stat.label} className="flex-1 bg-white/[0.03] rounded-[20px] border border-white/5 py-3.5 flex flex-col items-center justify-center backdrop-blur-sm shadow-sm">
              <span className="text-[17px] font-bold text-white leading-tight">{stat.value}</span>
              <span className="text-[9px] text-slate-400 mt-1 uppercase tracking-wider font-semibold">{stat.label}</span>
            </div>
          ))}
        </div>

        {/* Level Progress */}
        <div className="px-5 mt-6">
          <div className="bg-gradient-to-br from-white/[0.05] to-transparent border border-white/5 rounded-3xl p-5 backdrop-blur-md shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#84cc16]/5 rounded-full blur-2xl -mr-10 -mt-10" />
            <div className="relative z-10">
              <div className="flex justify-between items-end mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-[#84cc16]/20 flex items-center justify-center text-[#84cc16] font-bold text-[13px] border border-[#84cc16]/30">8</div>
                  <span className="font-semibold text-white text-[15px]">Уровень 8</span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium mb-0.5">до ур. 9: <span className="text-[#84cc16]">800 XP</span></span>
              </div>
              <div className="w-full h-3 rounded-full bg-black/40 border border-white/5 overflow-hidden p-[1px]">
                <div className="h-full bg-gradient-to-r from-[#84cc16] to-[#bef264] w-[65%] rounded-full shadow-[0_0_12px_rgba(132,204,22,0.6)] relative">
                  <div className="absolute top-0 right-0 bottom-0 w-6 bg-gradient-to-l from-white/40 to-transparent rounded-r-full" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 mt-8 flex border-b border-white/5 relative">
          {['Активность', 'Достижения', '3D Аватар'].map(tab => (
            <button 
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-3.5 px-1 flex-1 text-[14px] font-semibold transition-all relative ${activeTab === tab ? 'text-white' : 'text-slate-500 hover:text-slate-300'}`}
            >
              {tab}
              {activeTab === tab && (
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-[3px] bg-[#84cc16] rounded-t-full shadow-[0_-2px_8px_rgba(132,204,22,0.8)]" />
              )}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="px-5 mt-6">
          {activeTab === 'Активность' && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              
              {/* Mini bar chart */}
              <div className="bg-white/[0.02] border border-white/5 rounded-[24px] p-5 mb-6 backdrop-blur-md shadow-sm">
                <div className="flex justify-between items-center mb-5">
                  <span className="text-[14px] font-semibold text-slate-200">Активность</span>
                  <div className="bg-[#84cc16]/10 text-[#84cc16] px-2.5 py-1 rounded-md text-[11px] font-bold">12 ч</div>
                </div>
                
                <div className="flex items-end justify-between h-[88px] gap-2">
                  {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day, i) => {
                    const heights = [35, 50, 25, 70, 45, 90, 60];
                    const isToday = i === 5;
                    return (
                      <div key={day} className="flex flex-col items-center flex-1 gap-2.5 group cursor-pointer h-full justify-end">
                        <div className="w-full max-w-[32px] bg-black/30 rounded-md relative h-[64px] flex items-end overflow-hidden border border-white/5 group-hover:border-white/10 transition-colors">
                          <div 
                            className={`w-full rounded-md transition-all duration-500 ease-out ${isToday ? 'bg-gradient-to-t from-[#84cc16] to-[#bef264] shadow-[0_0_15px_rgba(132,204,22,0.4)]' : 'bg-white/10 group-hover:bg-white/20'}`}
                            style={{ height: `${heights[i]}%` }}
                          />
                        </div>
                        <span className={`text-[10px] uppercase tracking-wider ${isToday ? 'text-white font-bold' : 'text-slate-500'}`}>{day}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
              
              {/* Recent activity */}
              <div className="flex items-center justify-between mb-4 mt-2">
                <h3 className="text-[14px] font-semibold text-slate-200">История</h3>
                <span className="text-[12px] text-[#c026d3] font-medium cursor-pointer hover:text-[#d946ef] transition-colors">Все</span>
              </div>
              
              <div className="space-y-3">
                {[
                  { 
                    icon: <CheckCircle size={20} className="text-[#84cc16]" />, 
                    title: 'Квест «Старый Город»', 
                    time: '2 ч назад', 
                    detail: '+350 XP',
                    bg: 'bg-[#84cc16]/10',
                    border: 'border-[#84cc16]/20'
                  },
                  { 
                    icon: <Flame size={20} className="text-[#c026d3]" />, 
                    title: 'Стрик 5 дней!', 
                    time: 'Вчера', 
                    detail: 'x2 Опыт',
                    bg: 'bg-[#c026d3]/10',
                    border: 'border-[#c026d3]/20'
                  },
                  { 
                    icon: <Award size={20} className="text-[#3b82f6]" />, 
                    title: 'Ачивка «Странник»', 
                    time: '2 дня назад', 
                    detail: 'Редкая',
                    bg: 'bg-[#3b82f6]/10',
                    border: 'border-[#3b82f6]/20'
                  },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3.5 bg-white/[0.02] border border-white/5 p-3.5 rounded-[20px] backdrop-blur-sm active:scale-[0.98] transition-transform cursor-pointer hover:bg-white/[0.04]">
                    <div className={`w-12 h-12 rounded-[14px] ${item.bg} ${item.border} border flex items-center justify-center shrink-0`}>
                      {item.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[14px] font-semibold text-white truncate leading-tight">{item.title}</p>
                      <p className="text-[12px] text-slate-400 mt-1">{item.time}</p>
                    </div>
                    <div className="text-[12px] font-bold text-white shrink-0 bg-white/5 px-2.5 py-1 rounded-lg border border-white/5">
                      {item.detail}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {activeTab === 'Достижения' && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 py-16 flex flex-col items-center justify-center text-slate-500">
              <Award size={48} strokeWidth={1} className="text-white/10 mb-4" />
              <p className="text-sm">Загрузка достижений...</p>
            </div>
          )}
          {activeTab === '3D Аватар' && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 py-16 flex flex-col items-center justify-center text-slate-500">
              <User size={48} strokeWidth={1} className="text-white/10 mb-4" />
              <p className="text-sm">Генерация аватара...</p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Nav */}
      <div className="absolute bottom-0 left-0 w-full h-[90px] bg-[#09090b]/95 backdrop-blur-2xl border-t border-white/5 z-20 flex items-start justify-between px-6 pt-3 pb-8">
        <button className="flex flex-col items-center gap-1.5 text-slate-500 hover:text-white transition-colors">
          <Home size={22} strokeWidth={2} />
          <span className="text-[10px] font-medium">Главная</span>
        </button>
        <button className="flex flex-col items-center gap-1.5 text-slate-500 hover:text-white transition-colors">
          <MapIcon size={22} strokeWidth={2} />
          <span className="text-[10px] font-medium">Квесты</span>
        </button>
        
        <div className="relative -top-7">
          <button className="w-14 h-14 rounded-full bg-[#84cc16] flex items-center justify-center text-[#0d0d14] shadow-[0_8px_25px_rgba(132,204,22,0.4)] hover:scale-105 active:scale-95 transition-all">
            <Plus size={28} strokeWidth={2.5} />
          </button>
        </div>
        
        <button className="flex flex-col items-center gap-1.5 text-slate-500 hover:text-white transition-colors">
          <MessageCircle size={22} strokeWidth={2} />
          <span className="text-[10px] font-medium">Чаты</span>
        </button>
        <button className="flex flex-col items-center gap-1.5 text-white transition-colors relative">
          <div className="relative">
            <User size={22} strokeWidth={2.5} />
            <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#84cc16] border-2 border-[#09090b]" />
          </div>
          <span className="text-[10px] font-bold text-[#84cc16]">Профиль</span>
        </button>
      </div>

    </div>
  );
}
