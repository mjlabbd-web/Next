import React from 'react';
import { CalendarCheck2, Database, Home, LogOut, User, Users, Wallet } from 'lucide-react';
import { AppPage, Language } from '../types';
import { getCopy } from '../i18n';
import { NexasLogo } from './BrandLogo';

interface BottomNavProps {
  activePage: AppPage;
  lang: Language;
  onNavigate: (page: AppPage) => void;
  onLogout: () => void;
}

export function BottomNav({ activePage, lang, onNavigate, onLogout }: BottomNavProps) {
  const t = getCopy(lang);
  const isHome = activePage === 'home';
  const isPlan = activePage === 'plan';
  const isTeam = activePage === 'team';
  const isMyPlan = activePage === 'my-plan';
  const isProfile = activePage === 'profile';

  return (
    <>
      {/* Desktop Left Sidebar (lg+) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#08131d] text-white border-r border-white/10 z-40">
        <div className="px-6 py-6 flex items-center gap-3 border-b border-white/10">
          <NexasLogo className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <div className="font-bold text-lg tracking-tight text-white leading-tight truncate">
              {t.brandName}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {t.tagline}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
          {[
            { id: 'home' as AppPage, label: t.navHome, icon: Home },
            { id: 'my-plan' as AppPage, label: t.navMyPlan, icon: Database },
            { id: 'plan' as AppPage, label: t.navPlan, icon: CalendarCheck2 },
            { id: 'team' as AppPage, label: t.navTeamFull, icon: Users },
            { id: 'deposit' as AppPage, label: t.navDepositFull, icon: Wallet },
            { id: 'profile' as AppPage, label: t.navProfile, icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#12d67c] text-[#04140d] shadow-md shadow-emerald-500/20'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar (<lg) */}
      <nav
        aria-label="Primary Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#091520] text-slate-400 border-t border-white/5 pb-safe shadow-[0_-6px_24px_rgba(0,0,0,0.22)]"
      >
        <div className="grid grid-cols-5 items-end h-[64px] px-1 relative">
          {/* Home */}
          <button
            onClick={() => onNavigate('home')}
            className="flex flex-col items-center justify-center h-full min-h-[44px] relative cursor-pointer group"
          >
            <Home
              className={`w-[22px] h-[22px] transition-colors ${
                isHome ? 'text-[#15df82] fill-[#15df82]/20' : 'text-slate-400 group-hover:text-slate-200'
              }`}
              strokeWidth={isHome ? 2.4 : 1.9}
            />
            <span
              className={`text-[11px] mt-1 font-medium tracking-tight ${
                isHome ? 'text-[#15df82] font-semibold' : 'text-slate-400'
              }`}
            >
              {t.navHome}
            </span>
            {isHome && (
              <span className="absolute bottom-0 w-9 h-[3px] rounded-t-full bg-[#15df82]" />
            )}
          </button>

          {/* My Plan */}
          <button
            onClick={() => onNavigate('my-plan')}
            className="flex flex-col items-center justify-center h-full min-h-[44px] relative cursor-pointer group"
          >
            <Database
              className={`w-[22px] h-[22px] transition-colors ${
                isMyPlan ? 'text-[#15df82]' : 'text-slate-400 group-hover:text-slate-200'
              }`}
              strokeWidth={isMyPlan ? 2.3 : 1.9}
            />
            <span
              className={`text-[11px] mt-1 font-medium tracking-tight ${
                isMyPlan ? 'text-[#15df82] font-semibold' : 'text-slate-400'
              }`}
            >
              {t.navMyPlan}
            </span>
            {isMyPlan && (
              <span className="absolute bottom-0 w-9 h-[3px] rounded-t-full bg-[#15df82]" />
            )}
          </button>

          {/* Center Elevated Plan Circle Button */}
          <div className="flex flex-col items-center justify-end h-full pb-1.5 relative">
            <button
              onClick={() => onNavigate('plan')}
              aria-label={t.navPlan}
              className={`w-[54px] h-[54px] rounded-full flex items-center justify-center -mt-7 border-[3.5px] border-[#e8f7f2] shadow-lg transition-transform active:scale-95 cursor-pointer ${
                isPlan
                  ? 'bg-[#19e689] shadow-emerald-500/40 ring-2 ring-[#19e689]/40'
                  : 'bg-[#14d47b] shadow-emerald-500/30 hover:bg-[#19e689]'
              }`}
            >
              <CalendarCheck2 className="w-6 h-6 text-white" strokeWidth={2.2} />
            </button>
            <span
              className={`text-[11px] mt-1 font-medium tracking-tight ${
                isPlan ? 'text-[#15df82] font-semibold' : 'text-slate-300'
              }`}
            >
              {t.navPlan}
            </span>
          </div>

          {/* Team */}
          <button
            onClick={() => onNavigate('team')}
            className="flex flex-col items-center justify-center h-full min-h-[44px] relative cursor-pointer group"
          >
            <Users
              className={`w-[22px] h-[22px] transition-colors ${
                isTeam ? 'text-[#15df82]' : 'text-slate-400 group-hover:text-slate-200'
              }`}
              strokeWidth={isTeam ? 2.3 : 1.9}
            />
            <span
              className={`text-[11px] mt-1 font-medium tracking-tight ${
                isTeam ? 'text-[#15df82] font-semibold' : 'text-slate-400'
              }`}
            >
              {t.navTeam}
            </span>
            {isTeam && (
              <span className="absolute bottom-0 w-9 h-[3px] rounded-t-full bg-[#15df82]" />
            )}
          </button>

          {/* Profile */}
          <button
            onClick={() => onNavigate('profile')}
            className="flex flex-col items-center justify-center h-full min-h-[44px] relative cursor-pointer group"
          >
            <User
              className={`w-[22px] h-[22px] transition-colors ${
                isProfile ? 'text-[#15df82]' : 'text-slate-400 group-hover:text-slate-200'
              }`}
              strokeWidth={isProfile ? 2.3 : 1.9}
            />
            <span
              className={`text-[11px] mt-1 font-medium tracking-tight ${
                isProfile ? 'text-[#15df82] font-semibold' : 'text-slate-400'
              }`}
            >
              {t.navProfile}
            </span>
            {isProfile && (
              <span className="absolute bottom-0 w-9 h-[3px] rounded-t-full bg-[#15df82]" />
            )}
          </button>
        </div>
      </nav>
    </>
  );
}
