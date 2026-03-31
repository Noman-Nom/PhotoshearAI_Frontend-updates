import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, KeyRound, ShieldCheck, Mail, Smartphone, Clock, Trash2 } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Switch } from '../../../components/ui/Switch';
import { cn } from '../../../utils/cn';
import { motion } from 'framer-motion';

interface User {
    mfaEnabled?: boolean;
    mfaMethod?: string;
}

interface SecurityTabProps {
    user: User | null;
    isOauthUser: boolean;
    isOwner: boolean;
    onUpdatePassword: () => void;
    onMfaToggle: (checked: boolean) => void;
    onDeleteAccount: () => void;
}

const MFAMethod = ({ active, icon, label }: { active: boolean, icon: React.ReactNode, label: string }) => (
    <div className={cn(
        "flex items-center gap-4 p-5 rounded-2xl border transition-all cursor-pointer group",
        active ? "bg-black/5 border-black/20 text-slate-900 shadow-sm" : "bg-white/50 border-white/20 hover:bg-white text-slate-500 backdrop-blur-sm"
    )}>
        <div className={cn("p-3 rounded-xl flex-shrink-0 transition-colors shadow-sm", active ? "bg-black text-white" : "bg-white border border-white/20 text-slate-400 group-hover:text-slate-600")}>
            {icon}
        </div>
        <div className="text-start min-w-0">
            <p className={cn("text-[11px] font-black uppercase tracking-widest truncate", active ? "text-slate-900" : "text-slate-500")}>{label}</p>
            <p className={cn("text-[9px] font-bold uppercase mt-0.5", active ? "text-slate-500" : "text-slate-400")}>{active ? 'Primary Mode' : 'Configuration Required'}</p>
        </div>
    </div>
);

export const SecurityTab: React.FC<SecurityTabProps> = ({
    user,
    isOauthUser,
    isOwner,
    onUpdatePassword,
    onMfaToggle,
    onDeleteAccount
}) => {
    const navigate = useNavigate();

    return (
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-10 text-start"
        >
            <section>
                <div className="border-b border-white/10 pb-6 mb-10">
                    <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Account Security</h2>
                    <p className="text-xs text-slate-500 font-bold uppercase mt-1">Multi-layer protection for your platform data</p>
                </div>

                <div className="grid grid-cols-1 gap-6">
                    <Card className="p-8 bg-white/40 border border-white/20 backdrop-blur-xl rounded-[2rem] flex flex-col sm:flex-row items-center justify-between gap-8 hover:bg-white/60 transition-all shadow-xl shadow-slate-200/20">
                        <div className="flex items-center gap-6 flex-1 min-w-0">
                            <div className="w-14 h-14 rounded-2xl bg-white text-slate-800 flex items-center justify-center border border-white/40 flex-shrink-0 shadow-sm">
                                <Lock size={22} className="opacity-80" />
                            </div>
                            <div className="min-w-0">
                                <h4 className="text-sm font-black text-slate-900 uppercase tracking-wider">Password Management</h4>
                                <p className="text-xs text-slate-500 mt-1 truncate font-medium">Update your login credentials or recover access via OTP.</p>
                            </div>
                        </div>
                        <div className="flex gap-2 w-full sm:w-auto">
                            <button
                                onClick={onUpdatePassword}
                                className="px-8 h-12 text-[11px] font-black uppercase tracking-[0.15em] text-white bg-black rounded-xl hover:bg-slate-800 transition-all shadow-lg active:scale-95"
                            >
                                Update Password
                            </button>
                        </div>
                    </Card>

                    {isOauthUser && (
                        <Card className="p-8 bg-white/40 border border-white/20 backdrop-blur-xl rounded-[2rem] flex flex-col sm:flex-row items-center justify-between gap-8 hover:bg-white/60 transition-all shadow-xl shadow-slate-200/20">
                            <div className="flex items-center gap-6 flex-1 min-w-0">
                                <div className="w-14 h-14 rounded-2xl bg-white text-slate-800 flex items-center justify-center border border-white/40 flex-shrink-0 shadow-sm">
                                    <KeyRound size={22} className="opacity-80" />
                                </div>
                                <div className="min-w-0">
                                    <h4 className="text-sm font-black text-slate-900 uppercase tracking-wider">Set Password</h4>
                                    <p className="text-xs text-slate-500 mt-1 truncate font-medium">Add a password for email login alongside Google sign-in.</p>
                                </div>
                            </div>
                            <div className="flex gap-2 w-full sm:w-auto">
                                <button
                                    onClick={() => navigate('/set-password')}
                                    className="px-8 h-12 text-[11px] font-black uppercase tracking-[0.15em] text-white bg-black rounded-xl hover:bg-slate-800 transition-all shadow-lg active:scale-95"
                                >
                                    Set Password
                                </button>
                            </div>
                        </Card>
                    )}

                    <Card className="p-8 bg-white/40 border border-white/20 backdrop-blur-xl rounded-[2rem] hover:bg-white/60 transition-all shadow-xl shadow-slate-200/20">
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-8 mb-10">
                            <div className="flex items-center gap-6 flex-1 min-w-0">
                                <div className="w-14 h-14 rounded-2xl bg-white text-slate-800 flex items-center justify-center border border-white/40 flex-shrink-0 shadow-sm">
                                    <ShieldCheck size={22} className="opacity-80" />
                                </div>
                                <div className="min-w-0">
                                    <h4 className="text-sm font-black text-slate-900 uppercase tracking-wider">Multi-Factor Auth</h4>
                                    <p className="text-xs text-slate-500 mt-1 font-medium">Add an extra verification layer to your login process.</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-5 bg-white/50 backdrop-blur-sm px-6 py-4 rounded-2xl border border-white/20 shadow-sm">
                                <div className="text-right">
                                    <span className={cn(
                                        "text-[10px] font-black uppercase tracking-[0.15em] px-3 py-1.5 rounded-lg border block mb-1",
                                        user?.mfaEnabled ? "bg-black text-white border-black/20" : "bg-white text-slate-500 border-white/20"
                                    )}>
                                        {user?.mfaEnabled ? 'Shield Active' : 'MFA Disabled'}
                                    </span>
                                </div>
                                <Switch
                                    checked={user?.mfaEnabled || false}
                                    onCheckedChange={onMfaToggle}
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                            <MFAMethod active={!!user?.mfaEnabled && user?.mfaMethod === 'Email'} icon={<Mail size={18} />} label="Email Protocol" />
                            <MFAMethod active={!!user?.mfaEnabled && user?.mfaMethod === 'Authenticator'} icon={<Smartphone size={18} />} label="App Auth" />
                            <MFAMethod active={!!user?.mfaEnabled && user?.mfaMethod === 'SMS'} icon={<Clock size={18} />} label="SMS Logic" />
                        </div>
                    </Card>
                </div>
            </section>

            {/* Delete Account Section - Only for Members (Non-Owners) */}
            {!isOwner && (
                <section className="mt-16 pt-12 border-t border-rose-500/10">
                    <div className="border-b border-rose-500/10 pb-6 mb-10">
                        <h2 className="text-2xl font-black text-rose-500 uppercase tracking-tight">Danger Zone</h2>
                        <p className="text-xs text-rose-400/80 font-bold uppercase mt-1">Irreversible actions for your account</p>
                    </div>

                    <Card className="p-8 bg-rose-500/5 border border-rose-500/10 backdrop-blur-xl rounded-[2rem] flex flex-col sm:flex-row items-center justify-between gap-8 hover:bg-rose-500/10 transition-all shadow-xl shadow-rose-500/5">
                        <div className="flex items-center gap-6 flex-1 min-w-0">
                            <div className="w-14 h-14 rounded-2xl bg-white text-rose-500 flex items-center justify-center border border-rose-500/20 flex-shrink-0 shadow-sm">
                                <Trash2 size={22} className="opacity-80" />
                            </div>
                            <div className="min-w-0">
                                <h4 className="text-sm font-black text-rose-600 uppercase tracking-wider">Delete Account</h4>
                                <p className="text-xs text-rose-500/80 mt-1 font-medium">Permanently delete your account and all associated data. This action cannot be undone.</p>
                            </div>
                        </div>
                        <div className="flex gap-2 w-full sm:w-auto">
                            <button
                                onClick={onDeleteAccount}
                                className="px-8 h-12 text-[11px] font-black uppercase tracking-[0.15em] text-white bg-rose-500 rounded-xl hover:bg-rose-600 transition-all shadow-lg shadow-rose-500/20 active:scale-95"
                            >
                                Delete Account
                            </button>
                        </div>
                    </Card>
                </section>
            )}
        </motion.div>
    );
};
