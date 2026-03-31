import React from 'react';
import { CreditCard, Plus, Trash2, LockKeyhole } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { cn } from '../../../utils/cn';
import { motion } from 'framer-motion';

export interface PaymentMethod {
    id: string;
    brand: 'Visa' | 'Mastercard' | 'Amex' | 'Discover' | 'Unknown';
    last4: string;
    expiryDate: string;
    cardholderName: string;
    isDefault: boolean;
}

interface PaymentTabProps {
    paymentMethods: PaymentMethod[];
    isBillingLoading: boolean;
    onAddCard: () => void;
    onDeleteCard: (id: string) => void;
}

export const PaymentTab: React.FC<PaymentTabProps> = ({
    paymentMethods,
    isBillingLoading,
    onAddCard,
    onDeleteCard
}) => {
    return (
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8 text-start"
        >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
                <div>
                    <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Payment Details</h2>
                    <p className="text-xs text-slate-500 font-bold uppercase mt-1">Manage your authorized credit and debit cards</p>
                </div>
                <Button
                    onClick={onAddCard}
                    className="bg-black hover:bg-slate-800 text-white h-12 px-8 text-xs uppercase tracking-widest font-black rounded-xl shadow-lg transition-all active:scale-95"
                >
                    <Plus size={18} className="mr-2" /> Add Card
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {paymentMethods.length === 0 ? (
                    <Card className="col-span-full py-20 text-center border-dashed border border-white/20 bg-white/10 backdrop-blur-sm rounded-3xl">
                        <div className="w-16 h-16 bg-white/40 shadow-sm rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-400">
                            <CreditCard size={32} />
                        </div>
                        <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest">No payment methods added</p>
                    </Card>
                ) : (
                    paymentMethods.map(pm => (
                        <Card key={pm.id} className="p-6 bg-white/40 border border-white/20 backdrop-blur-xl rounded-3xl group relative overflow-hidden shadow-xl shadow-slate-200/20 hover:bg-white/60 transition-all">
                            <div className="flex justify-between items-start mb-8 relative z-10">
                                <div className={cn(
                                    "w-12 h-12 rounded-xl flex items-center justify-center shadow-sm border border-white/40",
                                    pm.brand === 'Visa' ? "bg-blue-50/80 text-blue-600" :
                                    pm.brand === 'Mastercard' ? "bg-orange-50/80 text-orange-600" :
                                    "bg-white/80 text-slate-600"
                                )}>
                                    <CreditCard size={24} />
                                </div>
                                <div className="flex gap-2">
                                    {pm.isDefault && (
                                        <span className="px-3 py-1 bg-black text-white text-[8px] font-black uppercase rounded-lg shadow-sm tracking-widest">Default</span>
                                    )}
                                    <button
                                        onClick={() => onDeleteCard(pm.id)}
                                        disabled={isBillingLoading}
                                        className="p-2 text-slate-400 hover:text-rose-500 hover:bg-white rounded-xl transition-all opacity-0 group-hover:opacity-100 disabled:opacity-50"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                            <div className="relative z-10">
                                <div className="text-xl font-black text-slate-900 tracking-[0.25em] mb-1 font-mono">
                                    •••• •••• •••• {pm.last4}
                                </div>
                                <div className="flex justify-between items-end">
                                    <div className="text-start">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Cardholder</p>
                                        <p className="text-[11px] font-bold text-slate-900 uppercase truncate max-w-[200px]">{pm.cardholderName}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Expiry</p>
                                        <p className="text-[11px] font-bold text-slate-900">{pm.expiryDate}</p>
                                    </div>
                                </div>
                            </div>
                            <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
                        </Card>
                    ))
                )}
            </div>

            <div className="p-6 bg-white/40 backdrop-blur-md rounded-[2rem] border border-white/20 flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center flex-shrink-0 border border-white/40">
                    <LockKeyhole size={18} className="text-slate-800" />
                </div>
                <div className="text-start pt-1">
                    <h4 className="text-sm font-black text-slate-900 uppercase tracking-tight">Enterprise Security Standards</h4>
                    <p className="text-[11px] text-slate-500 font-bold leading-relaxed mt-1 uppercase tracking-wider">
                        Card data is encrypted at the storage level. We adhere to strict PCI-DSS guidelines to ensure your financial credentials remain vault-protected and restricted to account owners.
                    </p>
                </div>
            </div>
        </motion.div>
    );
};
