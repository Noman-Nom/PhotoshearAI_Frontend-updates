import React from 'react';
import { Download, FileText } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { motion, AnimatePresence } from 'framer-motion';

export interface BillingHistoryItem {
    id: string;
    date: string;
    amount: string;
    currency: string;
    method: string;
    status: 'Paid' | 'Failed' | 'Pending';
}

interface BillingHistoryTabProps {
    billingHistory: BillingHistoryItem[];
    isBillingLoading: boolean;
}

const tableRowVariants = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0 }
};

export const BillingHistoryTab: React.FC<BillingHistoryTabProps> = ({
    billingHistory,
    isBillingLoading
}) => {
    return (
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8 text-start"
        >
            <div className="border-b border-white/10 pb-6 mb-10">
                <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Ledger & Billing</h2>
                <p className="text-xs text-slate-500 font-bold uppercase mt-1">Audit logs and financial records</p>
            </div>
            
            <div className="bg-white/40 border border-white/20 backdrop-blur-xl rounded-[3rem] overflow-hidden shadow-xl shadow-slate-200/20">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-white/50 border-b border-white/20">
                                <th className="px-10 py-6 text-[10px] font-black text-slate-500 uppercase tracking-[0.25em]">Date</th>
                                <th className="px-10 py-6 text-[10px] font-black text-slate-500 uppercase tracking-[0.25em]">Amount</th>
                                <th className="px-10 py-6 text-[10px] font-black text-slate-500 uppercase tracking-[0.25em]">Method</th>
                                <th className="px-10 py-6 text-[10px] font-black text-slate-500 uppercase tracking-[0.25em]">Status</th>
                                <th className="px-10 py-6 text-[10px] font-black text-slate-500 uppercase tracking-[0.25em] text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10 font-mono">
                            {isBillingLoading && !billingHistory.length ? (
                                <tr>
                                    <td colSpan={5} className="px-10 py-20 text-center">
                                        <div className="flex flex-col items-center justify-center space-y-4">
                                            <div className="w-12 h-12 rounded-2xl bg-white/50 flex items-center justify-center animate-pulse border border-white/40 shadow-sm">
                                                <FileText size={20} className="text-slate-400" />
                                            </div>
                                            <p className="text-xs font-black uppercase text-slate-400 tracking-wider">Syncing Ledger...</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : billingHistory.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-10 py-20 text-center">
                                        <div className="flex flex-col items-center justify-center space-y-4">
                                            <div className="w-12 h-12 rounded-2xl bg-white/50 flex items-center justify-center border border-white/40 shadow-sm">
                                                <FileText size={20} className="text-slate-400" />
                                            </div>
                                            <p className="text-[11px] font-black uppercase text-slate-400 tracking-widest">No billing history available.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                <AnimatePresence>
                                    {billingHistory.map((item, index) => (
                                        <motion.tr 
                                            key={item.id}
                                            variants={tableRowVariants}
                                            initial="hidden"
                                            animate="show"
                                            transition={{ delay: index * 0.05 }}
                                            className="hover:bg-white/60 transition-colors group relative"
                                        >
                                            <td className="px-10 py-6">
                                                <div className="text-[12px] font-black text-slate-900 uppercase tracking-tight">{new Date(item.date).toLocaleDateString()}</div>
                                                <div className="text-[10px] text-slate-400 mt-1 uppercase opacity-60">{item.id}</div>
                                            </td>
                                            <td className="px-10 py-6">
                                                <div className="text-[12px] font-black text-slate-900 uppercase">{item.amount} {item.currency}</div>
                                            </td>
                                            <td className="px-10 py-6">
                                                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-tight">{item.method}</div>
                                            </td>
                                            <td className="px-10 py-6">
                                                <span className={cn(
                                                    "px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-[0.1em] border shadow-sm backdrop-blur-sm", 
                                                    item.status === 'Paid' ? "bg-emerald-50/80 text-emerald-600 border-emerald-500/20" : 
                                                    item.status === 'Failed' ? "bg-rose-50/80 text-rose-600 border-rose-500/20" : 
                                                    "bg-amber-50/80 text-amber-600 border-amber-500/20"
                                                )}>
                                                    {item.status}
                                                </span>
                                            </td>
                                            <td className="px-10 py-6 text-right">
                                                <button className="p-3 text-slate-400 hover:text-black hover:bg-white rounded-xl transition-all opacity-0 group-hover:opacity-100 shadow-sm border border-transparent hover:border-white/40 active:scale-95">
                                                    <Download size={18} />
                                                </button>
                                            </td>
                                        </motion.tr>
                                    ))}
                                </AnimatePresence>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </motion.div>
    );
};
