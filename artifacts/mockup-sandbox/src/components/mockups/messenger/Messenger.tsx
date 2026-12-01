import React from 'react';
import { 
  ChevronLeft, 
  Phone, 
  MoreVertical, 
  Paperclip, 
  Mic, 
  Send,
  CheckCheck,
  Wifi,
  Battery,
  Signal,
  MapPin
} from 'lucide-react';

export function Messenger() {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 font-sans sm:bg-neutral-950">
      <div className="w-full max-w-[390px] h-[844px] bg-[#0f0f17] rounded-[48px] overflow-hidden relative shadow-[0_0_50px_rgba(0,0,0,0.5)] ring-[12px] ring-[#1a1a24] flex flex-col mx-auto">
        
        {/* Status bar */}
        <div className="h-12 w-full flex justify-between items-center px-6 pt-2 text-white/90 z-30 absolute top-0 left-0 bg-transparent pointer-events-none">
          <span className="text-[15px] font-semibold tracking-tight">9:41</span>
          <div className="flex items-center gap-1.5">
            <Signal className="w-4 h-4 fill-current" />
            <Wifi className="w-4 h-4" />
            <Battery className="w-6 h-6" />
          </div>
        </div>

        {/* Header */}
        <div className="pt-12 pb-3 px-2 bg-[#0f0f17]/85 backdrop-blur-xl border-b border-white/5 flex items-center gap-2 z-20 sticky top-0">
          <button className="p-2 text-lime-400 rounded-full hover:bg-white/5 transition-colors">
            <ChevronLeft className="w-7 h-7 -ml-1" />
          </button>
          
          <div className="flex-1 flex items-center gap-3 cursor-pointer">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-lime-500 to-emerald-400 flex items-center justify-center text-[#0f0f17] font-bold text-lg shadow-sm">
                КО
              </div>
              <div className="absolute bottom-0 right-0 w-3 h-3 bg-lime-400 border-2 border-[#0f0f17] rounded-full"></div>
            </div>
            <div className="flex flex-col">
              <span className="text-white font-medium text-[16px] leading-tight">Команда Охотники</span>
              <span className="text-lime-400 text-[13px] leading-tight">онлайн</span>
            </div>
          </div>
          
          <button className="p-2 text-white/70 rounded-full hover:bg-white/5 transition-colors">
            <Phone className="w-5 h-5" />
          </button>
          <button className="p-2 text-white/70 rounded-full hover:bg-white/5 transition-colors">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6 flex flex-col [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] pb-32">
          
          {/* Date Divider */}
          <div className="flex justify-center mb-2 mt-2">
            <span className="bg-[#1e1e2e]/80 backdrop-blur text-white/60 text-[11px] uppercase tracking-wider font-semibold px-3 py-1.5 rounded-full">
              Сегодня
            </span>
          </div>

          {/* Others Message */}
          <div className="flex gap-2.5 max-w-[85%] items-end">
            <div className="w-8 h-8 rounded-full bg-indigo-500 flex-shrink-0 flex items-center justify-center text-white text-xs font-bold mb-1 shadow-sm">
              М
            </div>
            <div className="flex flex-col gap-1 items-start">
              <span className="text-white/50 text-[13px] ml-2 font-medium">Максим</span>
              <div className="bg-[#1e1e2e] text-white px-4 py-2.5 rounded-[18px] rounded-bl-[4px] shadow-sm relative group">
                <span className="text-[15px] leading-relaxed">Ребят, я нашел первую подсказку у памятника!</span>
                <span className="text-white/40 text-[11px] ml-3 float-right mt-2 inline-block">14:20</span>
              </div>
            </div>
          </div>

          {/* Mine Message */}
          <div className="flex gap-2 max-w-[85%] self-end items-end justify-end">
            <div className="flex flex-col gap-1 items-end">
              <div className="bg-[#a3e635] text-[#0f0f17] px-4 py-2.5 rounded-[18px] rounded-br-[4px] shadow-sm relative group">
                <span className="text-[15px] leading-relaxed font-medium">Супер! Что там?</span>
                <div className="inline-flex items-center gap-1 ml-3 float-right mt-1.5 align-bottom">
                  <span className="text-[#0f0f17]/60 text-[11px] font-semibold">14:21</span>
                  <CheckCheck className="w-[14px] h-[14px] text-[#0f0f17]/80" />
                </div>
              </div>
            </div>
          </div>

          {/* Others Message with Image */}
          <div className="flex gap-2.5 max-w-[85%] items-end">
            <div className="w-8 h-8 rounded-full bg-indigo-500 flex-shrink-0 flex items-center justify-center text-white text-xs font-bold mb-1 shadow-sm">
              М
            </div>
            <div className="flex flex-col gap-1 items-start">
              <span className="text-white/50 text-[13px] ml-2 font-medium">Максим</span>
              <div className="bg-[#1e1e2e] text-white p-1 rounded-[18px] rounded-bl-[4px] shadow-sm">
                <div className="w-full sm:w-[240px] w-[220px] h-[160px] rounded-[14px] overflow-hidden mb-1 relative bg-[#2a2a3c]">
                  {/* Decorative map/clue image substitute */}
                  <div className="absolute inset-0 bg-gradient-to-br from-[#1a1a2e] to-[#16213e]">
                    <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>
                  </div>
                  <div className="absolute inset-0 flex flex-col items-center justify-center opacity-40">
                    <MapPin className="w-12 h-12 mb-2 text-lime-400" />
                    <span className="text-xs font-mono uppercase tracking-widest text-lime-400">Шифр найден</span>
                  </div>
                </div>
                <div className="px-3 pb-2 pt-1 relative">
                  <span className="text-[15px] leading-relaxed">Какой-то шифр. Похоже на координаты.</span>
                  <span className="text-white/40 text-[11px] ml-3 float-right mt-2 inline-block">14:23</span>
                </div>
              </div>
            </div>
          </div>

          {/* System Message */}
          <div className="flex justify-center my-6">
            <span className="bg-[#1e1e2e]/60 backdrop-blur-sm text-white/50 text-[13px] px-4 py-1.5 rounded-full text-center max-w-[80%] leading-snug border border-white/5">
              Алексей присоединился к команде
            </span>
          </div>

          {/* Others Message (Alex) */}
          <div className="flex gap-2.5 max-w-[85%] items-end">
            <div className="w-8 h-8 rounded-full bg-rose-500 flex-shrink-0 flex items-center justify-center text-white text-xs font-bold mb-1 shadow-sm">
              А
            </div>
            <div className="flex flex-col gap-1 items-start">
              <span className="text-white/50 text-[13px] ml-2 font-medium">Алексей</span>
              <div className="bg-[#1e1e2e] text-white px-4 py-2.5 rounded-[18px] rounded-bl-[4px] shadow-sm relative group">
                <span className="text-[15px] leading-relaxed">Всем привет! Я уже на точке сбора.</span>
                <span className="text-white/40 text-[11px] ml-3 float-right mt-2 inline-block">14:25</span>
              </div>
            </div>
          </div>

          {/* Mine Message */}
          <div className="flex gap-2 max-w-[85%] self-end items-end justify-end">
            <div className="flex flex-col gap-1 items-end">
              <div className="bg-[#a3e635] text-[#0f0f17] px-4 py-2.5 rounded-[18px] rounded-br-[4px] shadow-sm relative group">
                <span className="text-[15px] leading-relaxed font-medium">Давай к нам, скидываю геолокацию 📍</span>
                <div className="inline-flex items-center gap-1 ml-3 float-right mt-1.5 align-bottom">
                  <span className="text-[#0f0f17]/60 text-[11px] font-semibold">14:26</span>
                  <CheckCheck className="w-[14px] h-[14px] text-[#0f0f17]/80" />
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Input Bar */}
        <div className="absolute bottom-0 w-full px-3 pb-8 pt-3 bg-[#0f0f17]/80 backdrop-blur-xl border-t border-white/5 z-20">
          <div className="flex items-end gap-2">
            <button className="p-3 text-white/50 hover:text-white/90 transition-colors shrink-0 mb-0.5 rounded-full hover:bg-white/5">
              <Paperclip className="w-[22px] h-[22px]" />
            </button>
            
            <div className="flex-1 bg-[#1e1e2e]/90 rounded-[22px] min-h-[44px] flex items-center px-4 py-2 border border-white/10 shadow-[0_2px_10px_rgba(0,0,0,0.2)] transition-all focus-within:border-lime-500/30">
              <input 
                type="text" 
                placeholder="Написать сообщение..." 
                className="bg-transparent border-none outline-none text-white placeholder-white/40 text-[15px] w-full"
              />
              <button className="ml-2 text-white/50 hover:text-white/90 transition-colors rounded-full hover:bg-white/5 p-1">
                <Mic className="w-5 h-5" />
              </button>
            </div>
            
            <button className="w-[44px] h-[44px] bg-lime-400 hover:bg-lime-500 rounded-full flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(163,230,53,0.3)] text-[#0f0f17] transition-all mb-0.5 active:scale-95">
              <Send className="w-[20px] h-[20px] ml-0.5" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
