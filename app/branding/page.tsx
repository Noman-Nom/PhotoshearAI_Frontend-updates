
import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Search,
    Plus,
    Download,
    ExternalLink,
    Layout,
    Image as ImageIcon,
    Pencil,
    Trash2,
    AlertTriangle,
    X,
    Upload,
    Check,
    Globe,
    Mail,
    Instagram,
    Youtube,
    Facebook,
    Smartphone,
    Info,
    Move
} from 'lucide-react';
import { Sidebar } from '../../components/shared/Sidebar';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { cn } from '../../utils/cn';
import { useTranslation } from '../../contexts/LanguageContext';
import { useBranding } from '../../contexts/BrandingContext';
import { BrandingItem } from '../../services/brandingApi';
import { GridPosition } from '../../utils/positionHelpers';
import { PositionSelector } from '../../components/shared/PositionSelector';
import { ModernInput } from '../../components/ui/ModernInput';
import { uploadAsset } from '../../utils/api';
import { useWorkspace } from '../../contexts/WorkspaceContext';


const BrandingPage: React.FC = () => {
    const navigate = useNavigate();
    const { t, isRTL } = useTranslation();
    const { items: brandingItems, isLoading, createItem, updateItem, deleteItem } = useBranding();
    const { activeWorkspace } = useWorkspace();
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    // Delete Modal State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<BrandingItem | null>(null);

    // Add/Edit Branding Modal State
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [isDragging, setIsDragging] = useState(false);

    // Positioning States
    const [watermarkPosition, setWatermarkPosition] = useState<GridPosition>('top-right');
    const [detailsPosition, setDetailsPosition] = useState<GridPosition>('bottom-left');
    const [logoOpacity, setLogoOpacity] = useState(90);
    const [logoSize, setLogoSize] = useState(15);
    const [brandOpacity, setBrandOpacity] = useState(100);
    const [brandSize, setBrandSize] = useState(100);

    const [formData, setFormData] = useState<{
        brandName: string;
        website: string;
        instagram: string;
        youtube: string;
        facebook: string;
        status: 'active' | 'draft' | 'inactive';
    }>({
        brandName: '',
        website: '',
        instagram: '',
        youtube: '',
        facebook: '',
        status: 'draft'
    });

    const toggleSelect = (id: string) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setSelectedIds(newSet);
    };

    const filteredData = brandingItems.filter(item =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleDeleteClick = (item: BrandingItem) => {
        setItemToDelete(item);
        setIsDeleteModalOpen(true);
    };

    const confirmDelete = async () => {
        if (itemToDelete) {
            try {
                await deleteItem(itemToDelete.id);

                // Remove from selection if it was selected
                if (selectedIds.has(itemToDelete.id)) {
                    const newSet = new Set(selectedIds);
                    newSet.delete(itemToDelete.id);
                    setSelectedIds(newSet);
                }
            } catch (err) {
                console.error('Failed to delete branding item:', err);
            }

            setIsDeleteModalOpen(false);
            setItemToDelete(null);
        }
    };

    // Reset form helper
    const resetForm = () => {
        setFormData({
            brandName: '',
            website: '',
            instagram: '',
            youtube: '',
            facebook: '',
            status: 'draft'
        });
        setLogoPreview(null);
        setLogoFile(null);
        setWatermarkPosition('top-right');
        setDetailsPosition('bottom-left');
        setLogoOpacity(90);
        setLogoSize(15);
        setBrandOpacity(100);
        setBrandSize(100);
        setEditingId(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const openAddModal = () => {
        resetForm();
        setIsAddModalOpen(true);
    };

    const handleEditClick = (item: BrandingItem) => {
        setEditingId(item.id);
        setFormData({
            brandName: item.name,
            website: item.website === 'N/A' ? '' : item.website || '',
            instagram: item.instagram || '',
            facebook: item.facebook || '',
            youtube: item.youtube || '',
            status: item.status // Use existing status ('active' | 'draft' | 'inactive')
        });
        setLogoPreview(item.logo || null);
        setWatermarkPosition(item.watermarkPosition || 'top-right');
        setDetailsPosition(item.detailsPosition || 'bottom-left');
        setLogoOpacity(item.logoOpacity ?? 90);
        setLogoSize(item.logoSize ?? 15);
        setBrandOpacity(item.brandOpacity ?? 100);
        setBrandSize(item.brandSize ?? 100);
        setIsAddModalOpen(true);
    };

    // Add Branding Handlers
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setLogoFile(file);
            const url = URL.createObjectURL(file);
            setLogoPreview(url);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
            setLogoFile(file);
            const url = URL.createObjectURL(file);
            setLogoPreview(url);
        }
    };

    const removeLogo = (e: React.MouseEvent) => {
        e.stopPropagation();
        setLogoPreview(null);
        setLogoFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const getAbsolutePosition = (pos: GridPosition | undefined | null) => {
        if (!pos) return 'bottom-0 right-0';
        switch (pos) {
            case 'top-left': return 'top-0 left-0';
            case 'top-center': return 'top-0 left-1/2 -translate-x-1/2';
            case 'top-right': return 'top-0 right-0';
            case 'center-left': return 'top-1/2 left-0 -translate-y-1/2';
            case 'center': return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
            case 'center-right': return 'top-1/2 right-0 -translate-y-1/2';
            case 'bottom-left': return 'bottom-0 left-0';
            case 'bottom-center': return 'bottom-0 left-1/2 -translate-x-1/2';
            case 'bottom-right': return 'bottom-0 right-0';
            default: return 'bottom-0 right-0';
        }
    };

    const getTextAlignment = (pos: GridPosition | undefined | null) => {
        if (!pos) return 'text-center items-center';
        if (pos.includes('left')) return 'text-left items-start';
        if (pos.includes('right')) return 'text-right items-end';
        return 'text-center items-center';
    }

    const getGradientClass = (pos: GridPosition | undefined | null) => {
        if (!pos) return "bg-black/40";
        if (pos.startsWith('top')) return "bg-gradient-to-b from-black/80 via-black/20 to-transparent";
        if (pos.startsWith('bottom')) return "bg-gradient-to-t from-black/80 via-black/20 to-transparent";
        return "bg-black/40";
    }

    const getSocialLink = (platform: string, value: string) => {
        if (!value) return '#';
        let url = value.trim();

        if (platform === 'email') return `mailto:${url}`;

        if (platform === 'instagram' && url.startsWith('@')) {
            return `https://instagram.com/${url.substring(1)}`;
        }

        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            return `https://${url}`;
        }

        return url;
    };

    const handleSaveBranding = async () => {
        if (formData.brandName) {
            let finalLogoUrl = logoPreview || undefined;

            if (logoFile) {
                try {
                    const uploadResult = await uploadAsset({
                        filename: logoFile.name,
                        content_type: logoFile.type || undefined,
                        asset_type: 'logo',
                        workspace_id: activeWorkspace?.id || null
                    }, logoFile);
                    if (uploadResult?.asset_url) {
                        finalLogoUrl = uploadResult.asset_url;
                    }
                } catch (e) {
                    console.error("Failed to upload logo", e);
                    return;
                }
            }

            try {
                if (editingId) {
                    // Update existing via API
                    await updateItem(editingId, {
                        name: formData.brandName,
                        website: formData.website || undefined,
                        instagram: formData.instagram || undefined,
                        facebook: formData.facebook || undefined,
                        youtube: formData.youtube || undefined,
                        logoUrl: finalLogoUrl,
                        logo: finalLogoUrl,
                        watermarkPosition,
                        detailsPosition,
                        logoOpacity,
                        logoSize,
                        brandOpacity,
                        brandSize,
                        status: formData.status
                    });
                } else {
                    // Create new via API
                    await createItem({
                        name: formData.brandName,
                        website: formData.website || undefined,
                        instagram: formData.instagram || undefined,
                        facebook: formData.facebook || undefined,
                        youtube: formData.youtube || undefined,
                        logoUrl: finalLogoUrl,
                        logo: finalLogoUrl,
                        watermarkPosition,
                        detailsPosition,
                        logoOpacity,
                        logoSize,
                        brandOpacity,
                        brandSize,
                        status: formData.status
                    });
                }
            } catch (err) {
                console.error('Failed to save branding item:', err);
            }
        }

        setIsAddModalOpen(false);
        resetForm();
    };

    const getIcon = (type: string) => {
        switch (type) {
            case 'main':
                return (
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center shadow-sm">
                        <Layout className="text-white w-5 h-5" />
                    </div>
                );
            case 'summer':
                return (
                    <div className="w-10 h-10 rounded-lg bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-500">
                        <ImageIcon className="w-5 h-5" />
                    </div>
                );
            case 'dark':
                return (
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center shadow-sm">
                        <div className="w-5 h-5 rounded-full bg-indigo-500/20 border border-indigo-400/50"></div>
                    </div>
                );
            case 'holiday':
                return (
                    <div className="w-10 h-10 rounded-lg bg-green-50 border border-green-100 flex items-center justify-center text-green-600">
                        <ImageIcon className="w-5 h-5" />
                    </div>
                );
            default:
                return <div className="w-10 h-10 bg-slate-100 rounded-lg" />;
        }
    };

    // ... helpers ...

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'active':
                return "bg-emerald-50 text-emerald-600 border-emerald-100";
            case 'draft':
                return "bg-amber-50 text-amber-600 border-amber-100";
            case 'inactive':
                return "bg-slate-50 text-slate-500 border-slate-200";
            default:
                return "bg-slate-50 text-slate-500 border-slate-200";
        }
    };

    return (
        <div className="flex h-screen bg-slate-50 overflow-hidden font-sans relative">
            {/* Ambient Background */}
            <div className="absolute top-[-20%] right-[-10%] w-[800px] h-[800px] bg-purple-300/30 rounded-full blur-[120px] mix-blend-multiply opacity-100 animate-pulse pointer-events-none z-0"></div>
            <div className="absolute bottom-[-20%] left-[-10%] w-[600px] h-[600px] bg-blue-300/30 rounded-full blur-[100px] mix-blend-multiply opacity-100 animate-pulse pointer-events-none z-0"></div>

            <Sidebar />

            <div className="flex-1 flex flex-col h-full overflow-hidden z-10 relative">
                {/* Header */}
                <header className="flex-shrink-0 bg-white/70 backdrop-blur-xl border-b border-white/20 px-4 sm:px-8 py-6 sticky top-0 z-20">
                    <div className={cn("flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4", isRTL && "sm:flex-row-reverse")}>
                        <h1 className={cn("text-2xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent tracking-tight", isRTL && "text-right")}>{t('branding_title')}</h1>
                        <Button
                            className="bg-[#0F172A] hover:bg-[#1E293B] text-white w-full sm:w-auto shadow-lg rounded-xl transition-all duration-300 active:scale-95"
                            onClick={openAddModal}
                        >
                            <Plus size={18} className={isRTL ? "ml-2" : "mr-2"} />
                            {t('add_branding_btn')}
                        </Button>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                        <div className="relative flex-1 max-w-2xl">
                            <Search className={cn("absolute top-1/2 -translate-y-1/2 text-slate-400", isRTL ? "right-3" : "left-3")} size={18} />
                            <input
                                type="text"
                                placeholder={t('search_branding_placeholder')}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className={cn("w-full py-2.5 bg-white/60 backdrop-blur-md border border-white/40 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:bg-white transition-all shadow-sm text-start", isRTL ? "pr-10 pl-4" : "pl-10 pr-4")}
                            />
                        </div>
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-4 sm:p-8 bg-transparent">

                    {/* MOBILE VIEW: Card List (< md) */}
                    <div className="md:hidden space-y-4">
                        {filteredData.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 bg-white/60 backdrop-blur-xl rounded-2xl border border-white/40 shadow-sm">
                                <p>{t('no_branding_found')}</p>
                            </div>
                        ) : (
                            filteredData.map(item => (
                                <div key={item.id} className="bg-white/60 backdrop-blur-xl rounded-2xl border border-white/40 p-5 shadow-lg shadow-slate-200/50 hover:-translate-y-1 hover:shadow-xl transition-all duration-300 text-start group">
                                    {/* Header: Select + Logo + Name + Status */}
                                    <div className={cn("flex items-start justify-between mb-4", isRTL && "flex-row-reverse")}>
                                        <div className={cn("flex items-center gap-3 overflow-hidden", isRTL && "flex-row-reverse")}>
                                            <input
                                                type="checkbox"
                                                checked={selectedIds.has(item.id)}
                                                onChange={() => toggleSelect(item.id)}
                                                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 w-5 h-5 flex-shrink-0"
                                            />

                                            {/* Logo/Icon */}
                                            <div className="flex-shrink-0">
                                                {item.logo ? (
                                                    <div className="w-12 h-12 rounded-xl border border-slate-200/60 bg-white/80 p-1 flex items-center justify-center overflow-hidden shadow-sm">
                                                        <img src={item.logo} alt="Brand Logo" className="w-full h-full object-contain" />
                                                    </div>
                                                ) : (
                                                    getIcon(item.iconType)
                                                )}
                                            </div>

                                            <div className={cn("min-w-0 text-start", isRTL && "text-right")}>
                                                <h3 className="font-bold text-slate-900 text-base truncate">{item.name}</h3>
                                                <a
                                                    href={item.website !== 'N/A' ? `https://${item.website}` : '#'}
                                                    className="text-sm text-blue-600 hover:text-blue-700 truncate block transition-colors"
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    {item.website}
                                                </a>
                                            </div>
                                        </div>
                                    </div>

                                    {/* ... rest of mobile card ... */}

                                    <div className={cn("flex items-center gap-2 mb-4", isRTL ? "pr-10" : "pl-10", isRTL && "flex-row-reverse")}>
                                        {item.instagram && (
                                            <div className="w-7 h-7 rounded-full bg-pink-50 border border-pink-100 flex items-center justify-center text-pink-600 shadow-sm hover:scale-110 transition-transform cursor-pointer">
                                                <Instagram size={14} />
                                            </div>
                                        )}
                                        {item.facebook && (
                                            <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-sm hover:scale-110 transition-transform cursor-pointer">
                                                <Facebook size={14} />
                                            </div>
                                        )}
                                        {item.youtube && (
                                            <div className="w-7 h-7 rounded-full bg-red-50 border border-red-100 flex items-center justify-center text-red-600 shadow-sm hover:scale-110 transition-transform cursor-pointer">
                                                <Youtube size={14} />
                                            </div>
                                        )}
                                        {!item.instagram && !item.facebook && !item.youtube && (
                                            <span className="text-slate-400 text-sm italic">No socials</span>
                                        )}
                                    </div>

                                    {/* Footer: Date + Actions */}
                                    <div className={cn("flex items-center justify-between pt-4 border-t border-slate-200/60 mt-2", isRTL && "flex-row-reverse")}>
                                        <span className="text-[11px] text-slate-500 font-medium">Updated {item.lastUpdated}</span>
                                        <div className={cn("flex gap-2 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity", isRTL && "flex-row-reverse")}>
                                            <button
                                                onClick={() => handleEditClick(item)}
                                                className="p-2 bg-slate-100/80 text-slate-600 rounded-xl hover:bg-slate-200 hover:text-slate-900 border border-transparent hover:border-slate-300 transition-all shadow-sm"
                                            >
                                                <Pencil size={16} />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteClick(item)}
                                                className="p-2 bg-red-50/80 text-red-500 rounded-xl hover:bg-red-100 hover:text-red-700 border border-transparent hover:border-red-200 transition-all shadow-sm"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* DESKTOP VIEW: Table (>= md) */}
                    <div className="hidden md:block bg-white/60 backdrop-blur-xl rounded-3xl border border-white/40 shadow-xl overflow-hidden mb-8">
                        {/* Table Header */}
                        <div className={cn("grid grid-cols-[50px_2fr_2fr_1.5fr_1fr_80px] gap-4 px-6 py-5 bg-white/40 border-b border-white/40 text-[11px] font-bold text-slate-500 uppercase tracking-wider items-center min-w-[800px] text-start backdrop-blur-md", isRTL && "flex-row-reverse text-right")}>
                            <div className="flex justify-center">
                                <input type="checkbox" className="rounded border-slate-300 text-slate-900 focus:ring-slate-900" />
                            </div>
                            <div>{t('brand_identity_header')}</div>
                            <div>{t('website_header')}</div>
                            <div>{t('socials_header')}</div>

                            <div>{t('last_updated_header')}</div>
                            <div className={isRTL ? "text-left" : "text-right"}>{t('actions_header')}</div>
                        </div>

                        {/* Table Body */}
                        <div className="divide-y divide-slate-100/50 overflow-x-auto custom-scrollbar">
                            <div className="min-w-[800px]">
                                {filteredData.length === 0 ? (
                                    <div className="py-16 flex flex-col items-center justify-center text-slate-400 bg-white/20">
                                        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4 shadow-inner">
                                           <Search size={28} className="text-slate-300" />
                                        </div>
                                        <p className="text-base font-medium">{t('no_branding_found')}</p>
                                    </div>
                                ) : (
                                    filteredData.map((item) => (
                                        <div
                                            key={item.id}
                                            className={cn("grid grid-cols-[50px_2fr_2fr_1.5fr_1fr_80px] gap-4 px-6 py-5 items-center hover:bg-white/60 transition-all duration-300 group text-start", isRTL && "flex-row-reverse text-right")}
                                        >
                                            <div className="flex justify-center">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedIds.has(item.id)}
                                                    onChange={() => toggleSelect(item.id)}
                                                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                                                />
                                            </div>

                                            <div className={cn("flex items-center gap-4", isRTL && "flex-row-reverse")}>
                                                {item.logo ? (
                                                    <div className="w-12 h-12 rounded-xl border border-slate-200/60 bg-white shadow-sm p-1.5 flex items-center justify-center overflow-hidden transition-transform group-hover:scale-105">
                                                        <img src={item.logo} alt="Brand Logo" className="w-full h-full object-contain" />
                                                    </div>
                                                ) : (
                                                    getIcon(item.iconType)
                                                )}
                                                <span className="font-bold text-sm text-slate-900 group-hover:text-blue-600 transition-colors">{item.name}</span>
                                            </div>

                                            <div className={cn("flex items-center gap-2 group/link cursor-pointer overflow-hidden", isRTL && "flex-row-reverse")}>
                                                <span className="text-sm font-medium text-slate-600 group-hover/link:text-blue-600 transition-colors truncate">{item.website}</span>
                                                <ExternalLink size={14} className="text-blue-400 opacity-0 group-hover/link:opacity-100 transition-all -translate-x-2 group-hover/link:translate-x-0 flex-shrink-0" />
                                            </div>

                                            {/* Socials Column */}
                                            <div className={cn("flex items-center gap-2.5", isRTL && "flex-row-reverse")}>
                                                {item.instagram && (
                                                    <div className="w-8 h-8 rounded-full bg-pink-50/80 border border-pink-100 flex items-center justify-center text-pink-600 shadow-sm hover:scale-110 hover:bg-pink-100 transition-all cursor-pointer" title="Instagram">
                                                        <Instagram size={14} />
                                                    </div>
                                                )}
                                                {item.facebook && (
                                                    <div className="w-8 h-8 rounded-full bg-blue-50/80 border border-blue-100 flex items-center justify-center text-blue-600 shadow-sm hover:scale-110 hover:bg-blue-100 transition-all cursor-pointer" title="Facebook">
                                                        <Facebook size={14} />
                                                    </div>
                                                )}
                                                {item.youtube && (
                                                    <div className="w-8 h-8 rounded-full bg-red-50/80 border border-red-100 flex items-center justify-center text-red-600 shadow-sm hover:scale-110 hover:bg-red-100 transition-all cursor-pointer" title="YouTube">
                                                        <Youtube size={14} />
                                                    </div>
                                                )}
                                                {!item.instagram && !item.facebook && !item.youtube && (
                                                    <span className="text-slate-400 text-sm italic">-</span>
                                                )}
                                            </div>

                                            <div className="text-sm text-slate-500 font-medium">
                                                {item.lastUpdated}
                                            </div>

                                            <div className={cn("flex gap-2 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-x-2 group-hover:translate-x-0", isRTL ? "justify-start" : "justify-end")}>
                                                <button
                                                    onClick={() => handleEditClick(item)}
                                                    className="p-2 text-slate-400 hover:text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl shadow-sm transition-all hover:scale-105"
                                                    title="Edit"
                                                >
                                                    <Pencil size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteClick(item)}
                                                    className="p-2 text-red-400 hover:text-red-700 bg-white hover:bg-red-50 border border-red-100 rounded-xl shadow-sm transition-all hover:scale-105"
                                                    title="Delete"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Pagination Footer */}
                        {filteredData.length > 0 && (
                            <div className={cn("flex items-center justify-between px-6 py-4 border-t border-white/40 bg-white/40 backdrop-blur-md", isRTL && "flex-row-reverse")}>
                                <p className="text-xs font-medium text-slate-500">
                                    {t('showing_results').replace('{count}', filteredData.length.toString())}
                                </p>

                                <div className={cn("flex items-center gap-2", isRTL && "flex-row-reverse")}>
                                    <button className="flex items-center px-4 py-2 bg-white/80 border border-slate-200/60 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:shadow-sm transition-all disabled:opacity-50">
                                        {t('previous_btn')}
                                    </button>
                                    <button className="w-8 h-8 bg-[#0F172A] text-white rounded-lg text-xs font-bold flex items-center justify-center shadow-md">
                                        1
                                    </button>
                                    <button className="flex items-center px-4 py-2 bg-white/80 border border-slate-200/60 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:shadow-sm transition-all disabled:opacity-50">
                                        {t('next_btn')}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>

            {/* Delete Confirmation Modal */}
            <Modal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                title={t('delete_branding_title')}
            >
                <div className="flex flex-col items-center text-center space-y-4">
                    <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mb-2">
                        <AlertTriangle className="text-red-600 w-8 h-8" />
                    </div>

                    <div className="space-y-2 text-center">
                        <h4 className="text-lg font-bold text-slate-900">Are you sure?</h4>
                        <div className="text-sm text-slate-500 max-w-xs mx-auto leading-relaxed">
                            Are you sure you want to delete <span className="font-bold text-slate-900">{itemToDelete?.name}</span>?
                            This action cannot be undone.
                        </div>
                    </div>

                    <div className={cn("grid grid-cols-2 gap-4 w-full pt-4", isRTL && "flex-row-reverse")}>
                        <Button
                            variant="outline"
                            onClick={() => setIsDeleteModalOpen(false)}
                            className="w-full"
                        >
                            {t('cancel')}
                        </Button>
                        <Button
                            onClick={confirmDelete}
                            className="w-full bg-red-600 hover:bg-red-700 text-white border-transparent focus:ring-red-600"
                        >
                            {t('delete')}
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Add/Edit Branding Modal */}
            <Modal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                title={editingId ? t('edit_brand_identity_title') : t('new_brand_identity_title')}
                className="max-w-[70rem] w-full h-[85vh] md:h-[80vh] rounded-[2rem] shadow-2xl"
                contentClassName="p-0 overflow-hidden flex flex-col bg-white"
            >
                <div className={cn("flex flex-col lg:flex-row h-full bg-white overflow-y-auto lg:overflow-hidden", isRTL && "lg:flex-row-reverse")}>
                    {/* Left Column: Form Configuration */}
                    <div className="flex-1 flex flex-col lg:h-full h-auto bg-white relative z-10 w-full lg:w-3/5">
                        <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 sm:p-10 space-y-12 h-auto">

                            {/* Section: Watermark & Logo */}
                            <div className="space-y-6">
                                <div className={cn("text-start", isRTL && "text-right")}>
                                    <h3 className={cn("text-base font-bold text-slate-900 flex items-center gap-3", isRTL && "flex-row-reverse")}>
                                        <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-orange-500 shadow-sm border border-orange-100/50">
                                            <ImageIcon size={16} />
                                        </div>
                                        {t('logo_watermark_section')}
                                    </h3>
                                    <p className={cn("text-sm text-slate-500 mt-1", isRTL ? "mr-11" : "ml-11")}>{t('logo_watermark_desc')}</p>
                                </div>

                                <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm ring-1 ring-slate-100">
                                    <div className={cn("flex flex-col xl:flex-row gap-8", isRTL && "xl:flex-row-reverse")}>
                                        {/* Upload */}
                                        <div className="flex-2 w-full xl:w-2/3">
                                            <label className={cn("text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-3 block text-start", isRTL && "text-right")}>{t('upload_logo_label')}</label>
                                            <div
                                                className={cn(
                                                    "w-full h-48 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all duration-300 group relative",
                                                    isDragging ? "border-blue-400 bg-blue-50/50" : "border-slate-300 hover:border-blue-300 bg-slate-50/50",
                                                    logoPreview && "border-solid border-slate-200 bg-slate-50/30"
                                                )}
                                                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                                                onDragLeave={() => setIsDragging(false)}
                                                onDrop={handleDrop}
                                                onClick={() => !logoPreview && fileInputRef.current?.click()}
                                            >
                                                <input
                                                    type="file"
                                                    ref={fileInputRef}
                                                    className="hidden"
                                                    accept="image/*"
                                                    onChange={handleFileChange}
                                                />

                                                {logoPreview ? (
                                                    <div className="relative w-full h-full p-6 flex items-center justify-center">
                                                        <img src={logoPreview} alt="Logo" className="max-w-full max-h-full object-contain drop-shadow-sm" />
                                                        <button
                                                            onClick={removeLogo}
                                                            className="absolute top-4 right-4 p-2 bg-white text-slate-400 border border-slate-200 rounded-xl hover:text-red-500 hover:border-red-200 hover:bg-red-50 shadow-sm transition-all hover:scale-105"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-col items-center gap-4 text-slate-400 transition-transform duration-300 group-hover:-translate-y-1">
                                                        <div className="w-12 h-12 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center group-hover:border-blue-200 group-hover:text-blue-500 transition-colors">
                                                            <Upload size={20} className="text-slate-500" />
                                                        </div>
                                                        <div className="text-center">
                                                            <p className="text-sm font-bold text-slate-700 group-hover:text-slate-900 transition-colors">Click to upload</p>
                                                            <p className="text-xs text-slate-400 mt-1 font-medium">SVG, PNG, JPG (max 2MB)</p>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Logo Controls: Opacity & Size */}
                                            <div className="mt-6 space-y-5">
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                                    <div className="space-y-3">
                                                        <div className="flex justify-between items-center">
                                                            <label className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Logo Opacity</label>
                                                            <span className="text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{logoOpacity}%</span>
                                                        </div>
                                                        <div className="relative w-full h-[6px] bg-slate-100 rounded-full overflow-hidden">
                                                            <div className="absolute top-0 left-0 h-full bg-[#2563EB] rounded-full pointer-events-none" style={{ width: `${logoOpacity}%` }}></div>
                                                            <input
                                                                type="range"
                                                                min="10" max="100"
                                                                value={logoOpacity}
                                                                onChange={(e) => setLogoOpacity(parseInt(e.target.value))}
                                                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="space-y-3">
                                                        <div className="flex justify-between items-center">
                                                            <label className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Logo Size</label>
                                                            <span className="text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{logoSize}%</span>
                                                        </div>
                                                        <div className="relative w-full h-[6px] bg-slate-100 rounded-full overflow-hidden">
                                                            <div className="absolute top-0 left-0 h-full bg-[#2563EB] rounded-full pointer-events-none" style={{ width: `${(logoSize/100)*100}%` }}></div>
                                                            <input
                                                                type="range"
                                                                min="5" max="100"
                                                                value={logoSize}
                                                                onChange={(e) => setLogoSize(parseInt(e.target.value))}
                                                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Position Selector for Logo */}
                                        <div className="w-full xl:w-48 flex-shrink-0">
                                            <label className={cn("text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-3 block text-start", isRTL && "text-right")}>{t('logo_position_label')}</label>
                                            <div className="bg-slate-50/50 p-4 rounded-[1.25rem] border border-slate-100 inline-block w-full">
                                                <PositionSelector current={watermarkPosition} onChange={setWatermarkPosition} />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Section: Brand Identity */}
                            <div className="space-y-6">
                                <div className={cn("text-start", isRTL && "text-right")}>
                                    <h3 className={cn("text-base font-bold text-slate-900 flex items-center gap-3", isRTL && "flex-row-reverse")}>
                                        <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 shadow-sm border border-blue-100/50">
                                            <Layout size={16} />
                                        </div>
                                        {t('brand_identity_section')}
                                    </h3>
                                    <p className={cn("text-sm text-slate-500 mt-1", isRTL ? "mr-11" : "ml-11")}>{t('brand_identity_desc')}</p>
                                </div>

                                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm ring-1 ring-slate-100 p-6 sm:p-8 space-y-6 relative overflow-hidden">
                                     <div className={cn("absolute top-8 w-32 z-10 hidden xl:block", isRTL ? "left-8" : "right-8")}>
                                        <label className={cn("text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-2 block", isRTL ? "text-left" : "text-right")}>{t('text_position_label')}</label>
                                        <div className={cn("scale-[0.80] bg-slate-50/50 p-3 rounded-2xl border border-slate-100", isRTL ? "origin-top-left" : "origin-top-right")}>
                                            <PositionSelector current={detailsPosition} onChange={setDetailsPosition} />
                                        </div>
                                    </div>

                                    {/* Mobile Text Position Selector */}
                                    <div className="block xl:hidden mb-6 text-start">
                                        <label className={cn("text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-3 block", isRTL && "text-right")}>{t('text_position_label')}</label>
                                        <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 inline-block">
                                            <PositionSelector current={detailsPosition} onChange={setDetailsPosition} />
                                        </div>
                                    </div>

                                    <div className={cn("grid grid-cols-1 gap-6", isRTL ? "xl:pl-32" : "xl:pr-32")}>
                                        <div>
                                            <label className={cn("text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-2 block text-start", isRTL && "text-right")}>{t('brand_name_label')} *</label>
                                            <input
                                                name="brandName"
                                                value={formData.brandName}
                                                onChange={handleInputChange}
                                                placeholder="e.g. Acme Photography"
                                                className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-colors"
                                            />
                                        </div>

                                        <div>
                                            <label className={cn("text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-2 block text-start", isRTL && "text-right")}>{t('website_label')}</label>
                                            <input
                                                name="website"
                                                value={formData.website}
                                                onChange={handleInputChange}
                                                placeholder="e.g. acmephotography.com"
                                                className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-colors"
                                            />
                                        </div>
                                    </div>

                                    {/* Identity Controls: Opacity & Size */}
                                    <div className="pt-6 mt-6 space-y-5">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                            <div className="space-y-3">
                                                <div className="flex justify-between items-center">
                                                    <label className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Identity Opacity</label>
                                                    <span className="text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{brandOpacity}%</span>
                                                </div>
                                                <div className="relative w-full h-[6px] bg-slate-100 rounded-full overflow-hidden">
                                                    <div className="absolute top-0 left-0 h-full bg-[#2563EB] rounded-full pointer-events-none" style={{ width: `${brandOpacity}%` }}></div>
                                                    <input
                                                        type="range"
                                                        min="10" max="100"
                                                        value={brandOpacity}
                                                        onChange={(e) => setBrandOpacity(parseInt(e.target.value))}
                                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                                    />
                                                </div>
                                            </div>
                                            <div className="space-y-3">
                                                <div className="flex justify-between items-center">
                                                    <label className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Identity Size</label>
                                                    <span className="text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">{brandSize}%</span>
                                                </div>
                                                <div className="relative w-full h-[6px] bg-slate-100 rounded-full overflow-hidden">
                                                    <div className="absolute top-0 left-0 h-full bg-[#2563EB] rounded-full pointer-events-none" style={{ width: `${((brandSize-50)/100)*100}%` }}></div>
                                                    <input
                                                        type="range"
                                                        min="50" max="150"
                                                        value={brandSize}
                                                        onChange={(e) => setBrandSize(parseInt(e.target.value))}
                                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Sticky Footer for Buttons */}
                        <div className={cn("py-4 px-8 bg-white border-t border-slate-100 flex items-center justify-end gap-3 z-10 sticky bottom-0 mt-auto", isRTL && "flex-row-reverse")}>
                            <Button
                                variant="outline"
                                onClick={() => setIsAddModalOpen(false)}
                                className="border border-slate-200 text-slate-600 hover:bg-slate-50 h-10 px-6 rounded-lg font-bold transition-all hover:border-slate-300"
                            >
                                {t('cancel')}
                            </Button>
                            <Button
                                onClick={handleSaveBranding}
                                disabled={!formData.brandName.trim()}
                                className="bg-[#64748B] hover:bg-slate-600 text-white px-6 h-10 text-sm font-bold shadow-sm rounded-lg whitespace-nowrap transition-all"
                            >
                                {editingId ? t('save') : t('save_branding_btn')}
                            </Button>
                        </div>
                    </div>

                    {/* Right Column: Sticky Preview */}
                    <div className={cn("w-full lg:w-[480px] bg-slate-50 border-l border-slate-100 flex flex-col z-10 h-[500px] lg:h-auto flex-shrink-0 relative", isRTL && "border-l-0 border-r")}>
                        <div className={cn("px-8 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 z-10", isRTL && "flex-row-reverse")}>
                            <h3 className="text-xs font-bold text-slate-900">{t('live_preview_label')}</h3>
                            <div className="px-2 py-0.5 bg-green-50 text-emerald-600 text-[10px] font-bold uppercase tracking-widest rounded-md border border-green-100">
                                {t('updated_just_now')}
                            </div>
                        </div>

                        <div className="flex-1 p-6 sm:p-8 flex flex-col gap-6 overflow-y-auto custom-scrollbar">
                            {/* Preview Card */}
                            <div className="w-full bg-slate-900 rounded-2xl overflow-hidden shadow-xl border border-slate-200/50 relative group aspect-[4/5] md:aspect-auto md:h-[400px]">
                                {/* Simulated Image */}
                                <img
                                    src="https://images.unsplash.com/photo-1519741497674-611481863552?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80"
                                    className="w-full h-full object-cover mix-blend-normal"
                                    alt="Preview"
                                    onError={(e) => {
                                        (e.target as HTMLImageElement).style.display = 'none';
                                    }}
                                />

                                {/* Dynamic Overlay Gradient based on Text Position */}
                                <div className={cn("absolute inset-0 pointer-events-none transition-all duration-500", getGradientClass(detailsPosition))} />

                                {/* Watermark Overlay (Logo) */}
                                <div className={cn(
                                    "absolute p-4 transition-all duration-300 pointer-events-none",
                                    getAbsolutePosition(watermarkPosition)
                                )}>
                                    {logoPreview ? (
                                        <img
                                            src={logoPreview}
                                            alt="Watermark"
                                            style={{ opacity: logoOpacity / 100, width: `${logoSize * 5}px` }}
                                            className="object-contain grayscale-[30%] brightness-110 drop-shadow-md"
                                        />
                                    ) : (
                                        <div className="px-4 py-2 border-2 border-white/40 text-white/50 font-bold text-lg tracking-widest uppercase backdrop-blur-[1px]">
                                            {formData.brandName || "LOGO"}
                                        </div>
                                    )}
                                </div>

                                {/* Branding Info Overlay (Text & Socials) */}
                                <div className={cn(
                                    "absolute p-4 text-white space-y-3 transition-all duration-300 flex flex-col w-full max-w-[80%]",
                                    getAbsolutePosition(detailsPosition),
                                    getTextAlignment(detailsPosition)
                                )} style={{ opacity: brandOpacity / 100 }}>
                                    <div>
                                        <h4 className="font-bold drop-shadow-sm leading-tight" style={{ fontSize: `${(brandSize / 100) * 1.125}rem` }}>{formData.brandName || 'Brand Name'}</h4>
                                        {formData.website && (
                                            <p className="mt-1 font-medium tracking-wide drop-shadow-sm" style={{ fontSize: `${(brandSize / 100) * 0.75}rem`, opacity: 0.8 }}>
                                                {formData.website}
                                            </p>
                                        )}
                                    </div>

                                    {/* Social Icons Row */}
                                    <div className={cn("flex items-center gap-2 pointer-events-auto", isRTL && "flex-row-reverse")}>
                                        {formData.instagram && (
                                            <a
                                                href={getSocialLink('instagram', formData.instagram)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-1.5 bg-white/10 rounded-full border border-white/5 backdrop-blur-md shadow-sm hover:bg-white/20 transition-colors"
                                                title="Instagram"
                                            >
                                                <Instagram size={12} className="text-white" />
                                            </a>
                                        )}
                                        {formData.facebook && (
                                            <a
                                                href={getSocialLink('facebook', formData.facebook)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-1.5 bg-white/10 rounded-full border border-white/5 backdrop-blur-md shadow-sm hover:bg-white/20 transition-colors"
                                                title="Facebook"
                                            >
                                                <Facebook size={12} className="text-white" />
                                            </a>
                                        )}
                                        {formData.youtube && (
                                            <a
                                                href={getSocialLink('youtube', formData.youtube)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-1.5 bg-white/10 rounded-full border border-white/5 backdrop-blur-md shadow-sm hover:bg-white/20 transition-colors"
                                                title="Youtube"
                                            >
                                                <Youtube size={12} className="text-white" />
                                            </a>
                                        )}

                                        {/* Placeholder if none entered */}
                                        {!formData.instagram && !formData.facebook && !formData.youtube && (
                                            <div className={cn("flex gap-2 opacity-30", isRTL && "flex-row-reverse")}>
                                                <div className="p-1.5 bg-white/10 rounded-full border border-white/5"><Instagram size={12} /></div>
                                                <div className="p-1.5 bg-white/10 rounded-full border border-white/5"><Facebook size={12} /></div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Label */}
                                <div className={cn("absolute top-4 px-2 py-1 bg-black/50 backdrop-blur-md rounded text-[10px] font-bold text-white uppercase tracking-wider border border-white/10 z-20 group-hover:opacity-0 transition-opacity", isRTL ? "right-4" : "left-4")}>
                                    {t('client_gallery_view_label')}
                                </div>
                            </div>

                            {/* Helper Text */}
                            <div className={cn("flex items-start gap-3 p-4 bg-blue-50 rounded-xl border border-blue-100 text-blue-800 text-start", isRTL && "text-right flex-row-reverse")}>
                                <Info size={16} className="mt-0.5 flex-shrink-0" />
                                <p className="text-xs leading-relaxed">
                                    {t('positioning_tip')}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

// Modern Input Component



export default BrandingPage;
