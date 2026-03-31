import React from 'react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { motion } from 'framer-motion';

export interface ProfileForm {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    companyName: string;
}

interface ProfileTabProps {
    profileForm: ProfileForm;
    setProfileForm: (form: ProfileForm) => void;
    onSave: () => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({ profileForm, setProfileForm, onSave }) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
        >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
                <div className="text-start">
                    <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Personal Information</h2>
                    <p className="text-xs text-slate-500 font-bold uppercase mt-1">Manage your identity and credentials</p>
                </div>
                <Button 
                    onClick={onSave} 
                    className="bg-black hover:bg-slate-800 text-white h-12 px-10 text-xs uppercase tracking-[0.15em] font-black rounded-xl shadow-lg active:scale-95 transition-all"
                >
                    Save Changes
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10">
                <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">First Name</label>
                    <Input 
                        value={profileForm.firstName} 
                        onChange={e => setProfileForm({ ...profileForm, firstName: e.target.value })} 
                        className="bg-white/50 border-white/20 backdrop-blur-sm rounded-xl h-12 font-bold focus:bg-white transition-colors" 
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Last Name</label>
                    <Input 
                        value={profileForm.lastName} 
                        onChange={e => setProfileForm({ ...profileForm, lastName: e.target.value })} 
                        className="bg-white/50 border-white/20 backdrop-blur-sm rounded-xl h-12 font-bold focus:bg-white transition-colors" 
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
                    <Input 
                        value={profileForm.email} 
                        onChange={e => setProfileForm({ ...profileForm, email: e.target.value })} 
                        className="bg-white/50 border-white/20 backdrop-blur-sm rounded-xl h-12 font-bold focus:bg-white transition-colors" 
                    />
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter italic">Updating email triggers a verification OTP code.</p>
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Phone Number</label>
                    <Input 
                        value={profileForm.phone} 
                        onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })} 
                        className="bg-white/50 border-white/20 backdrop-blur-sm rounded-xl h-12 font-bold focus:bg-white transition-colors" 
                    />
                </div>
                <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Company Name</label>
                    <Input 
                        value={profileForm.companyName} 
                        onChange={e => setProfileForm({ ...profileForm, companyName: e.target.value })} 
                        className="bg-white/50 border-white/20 backdrop-blur-sm rounded-xl h-12 font-bold focus:bg-white transition-colors" 
                    />
                </div>
            </div>
        </motion.div>
    );
};
