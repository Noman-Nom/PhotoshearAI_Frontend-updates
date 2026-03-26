import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  Upload,
  Image as ImageIcon,
  Globe,
  Smartphone,
  Lock,
  Copy,
  Shield,
  X,
  Save,
  User,
  Mail,
  Layout,
  Check,
  Instagram,
  Facebook,
  Youtube,
  Plus,
  Info,
  ChevronLeft
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { TextArea } from '../../components/ui/TextArea';
import { Switch } from '../../components/ui/Switch';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { cn } from '../../utils/cn';
import { Sidebar } from '../../components/shared/Sidebar';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useTranslation } from '../../contexts/LanguageContext';
import { useBranding } from '../../contexts/BrandingContext';
import { useEvents } from '../../contexts/EventsContext';
import { addSimulatedEmail } from '../../constants';
// Note: EMAIL_REGEX should be imported from validators. If not available, we'll define it locally or import if known.
// Assuming it exists as per previous file content.
import { EMAIL_REGEX } from '../../utils/validators';
import { uploadAsset } from '../../utils/api';
import { GridPosition, getAbsolutePosition, getGradientClass, getTextAlignment } from '../../utils/positionHelpers';
import { BrandingItem } from '../../services/brandingApi';
import { PositionSelector } from '../../components/shared/PositionSelector';
import { useFileUpload } from '../../hooks/useFileUpload';
import { ModernInput } from '../../components/ui/ModernInput';

// Define FieldLabel component inline or import if it was external, but it was inline in the previous file.
const FieldLabel = ({ children, optional }: { children?: React.ReactNode, optional?: boolean }) => {
  const { t } = useTranslation();
  return (
    <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
      {children}
      {optional && <span className="text-slate-400 font-normal normal-case ml-2 opacity-70">({t('draft')})</span>}
    </label>
  );
};

// Animation Variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 24 }
  }
};

const CreateEventPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeWorkspace } = useWorkspace();
  const { t, isRTL } = useTranslation();
  const { createEvent, updateEvent, getEventById, isLoading: isSaving } = useEvents();
  const [searchParams] = useSearchParams();
  const eventId = searchParams.get('id');
  const isEditMode = !!eventId;

  // Form State
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [type, setType] = useState('conference');
  const [description, setDescription] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Switch State
  const [isBrandingEnabled, setIsBrandingEnabled] = useState(false);
  const [isPublicVisible, setIsPublicVisible] = useState(true);
  const [isSecurityEnabled, setIsSecurityEnabled] = useState(false);
  const [pinCode, setPinCode] = useState(() => {
    // Auto-generate a 4-digit PIN for new events
    return String(Math.floor(1000 + Math.random() * 9000));
  });

  /* eslint-disable @typescript-eslint/no-unused-vars */
  const { activeItems: availableBranding, createItem } = useBranding();
  /* eslint-enable @typescript-eslint/no-unused-vars */

  const [selectedBrandingId, setSelectedBrandingId] = useState<string>('');

  // Add Branding Modal State
  const [isAddBrandingModalOpen, setIsAddBrandingModalOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState('');
  const [newBrandWebsite, setNewBrandWebsite] = useState('');
  const [newBrandInstagram, setNewBrandInstagram] = useState('');
  const [newBrandFacebook, setNewBrandFacebook] = useState('');
  const [newBrandYoutube, setNewBrandYoutube] = useState('');
  // Branding Logo Upload Hook
  const logoUpload = useFileUpload({ accept: ['image/*'] });

  const [watermarkPosition, setWatermarkPosition] = useState<GridPosition>('top-right');
  const [detailsPosition, setDetailsPosition] = useState<GridPosition>('bottom-left');
  const [logoOpacity, setLogoOpacity] = useState(90);
  const [logoSize, setLogoSize] = useState(15);
  const [brandOpacity, setBrandOpacity] = useState(100);
  const [brandSize, setBrandSize] = useState(100);

  // File Upload State
  // Event Cover Upload Hook
  const coverUpload = useFileUpload({ accept: ['image/*'] });

  useEffect(() => {
    const loadEventData = async () => {
      if (isEditMode && eventId) {
        const data = await getEventById(eventId);
        if (data) {
          setTitle(data.title);
          // Parse date from API format (YYYY-MM-DD)
          if (data.event_date) {
            setDate(data.event_date);
          }
          setType(data.event_type || 'conference');
          setDescription(data.description || '');
          setCustomerName(data.customer_name || '');
          setCustomerEmail(data.customer_email || '');
          coverUpload.setPreview(data.cover_url || null);
          if (data.branding_enabled && data.branding_id) {
            setIsBrandingEnabled(true);
            setSelectedBrandingId(data.branding_id);
          } else {
            setIsBrandingEnabled(false);
            setSelectedBrandingId('');
          }
          if (data.pin_required) {
            setIsSecurityEnabled(true);
            setPinCode(data.pin_code || '');
          } else {
            setIsSecurityEnabled(false);
            setPinCode('');
          }
        }
      }
    };
    loadEventData();
  }, [isEditMode, eventId, getEventById]);

  const clearError = (field: string) => {
    if (errors[field]) {
      setErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSaveBranding = async () => {
    if (!newBrandName.trim()) return;

    try {
      let finalLogoUrl = logoUpload.preview || undefined;

      if (logoUpload.file) {
        try {
          const uploadResult = await uploadAsset({
            filename: (logoUpload.file as File).name,
            content_type: (logoUpload.file as File).type || undefined,
            asset_type: 'logo',
            workspace_id: activeWorkspace?.id || null
          }, logoUpload.file as File);
          if (uploadResult?.asset_url) {
            finalLogoUrl = uploadResult.asset_url;
          }
        } catch (e) {
          console.error("Failed to upload branding logo", e);
          return;
        }
      }

      const newItem = await createItem({
        name: newBrandName,
        website: newBrandWebsite || undefined,
        instagram: newBrandInstagram || undefined,
        facebook: newBrandFacebook || undefined,
        youtube: newBrandYoutube || undefined,
        logo: finalLogoUrl,
        logoUrl: finalLogoUrl,
        watermarkPosition,
        detailsPosition,
        logoOpacity,
        logoSize,
        brandOpacity,
        brandSize
      });

      setSelectedBrandingId(newItem.id);
      clearError('branding');
      setIsAddBrandingModalOpen(false);
      resetBrandingForm();
    } catch (e) {
      console.error("Failed to save branding", e);
    }
  };

  const resetBrandingForm = () => {
    setNewBrandName('');
    setNewBrandWebsite('');
    setNewBrandInstagram('');
    setNewBrandFacebook('');
    setNewBrandYoutube('');
    logoUpload.removeFile();
    setWatermarkPosition('top-right');
    setDetailsPosition('bottom-left');
    setLogoOpacity(90);
    setLogoSize(15);
    setBrandOpacity(100);
    setBrandSize(100);
  };

  const handleSave = async () => {
    const newErrors: Record<string, string> = {};

    if (!title.trim()) {
      newErrors.title = "Event name is required";
    }

    if (!date) {
      newErrors.date = "Event date is required";
    }

    if (!customerName.trim()) {
      newErrors.customerName = "Customer name is required";
    }

    if (!customerEmail.trim()) {
      newErrors.customerEmail = "Customer email is required";
    } else if (!EMAIL_REGEX.test(customerEmail.trim())) {
      newErrors.customerEmail = "Please enter a valid email address";
    }

    if (isBrandingEnabled && !selectedBrandingId) {
      newErrors.branding = "Please select a Brand Identity";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      // Find first error and scroll to it if possible (optional enhancement)
      return;
    }

    let finalCoverUrl = coverUpload.preview || 'https://images.unsplash.com/photo-1519225448526-0a0295155809?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80';
    if (coverUpload.file) {
      try {
        const uploadResult = await uploadAsset({
          filename: coverUpload.file.name,
          content_type: coverUpload.file.type || 'image/jpeg',
          asset_type: 'banner',
          workspace_id: activeWorkspace?.id
        }, coverUpload.file);
        finalCoverUrl = uploadResult.asset_url;
      } catch (error) {
        console.error('Error uploading cover:', error);
        setErrors({ submit: 'Failed to upload cover image. Please try again.' });
        return;
      }
    }

    try {
      if (isEditMode && eventId) {
        // Update existing event via API
        await updateEvent(eventId, {
          title,
          event_date: date,
          event_type: type,
          description,
          branding_enabled: isBrandingEnabled,
          branding_id: isBrandingEnabled ? selectedBrandingId : undefined,
          cover_url: finalCoverUrl,
          customer_name: customerName,
          customer_email: customerEmail,
          pin_required: isSecurityEnabled,
          pin_code: isSecurityEnabled ? pinCode : undefined
        });
      } else {
        // Create new event via API
        await createEvent({
          title,
          event_date: date,
          event_type: type,
          description,
          branding_enabled: isBrandingEnabled,
          branding_id: isBrandingEnabled ? selectedBrandingId : undefined,
          cover_url: finalCoverUrl,
          customer_name: customerName,
          customer_email: customerEmail,
          pin_required: isSecurityEnabled,
          pin_code: isSecurityEnabled ? pinCode : undefined
        });

        // Send simulated email for new events
        if (customerEmail) {
          addSimulatedEmail({
            to: customerEmail,
            subject: `Event Created: ${title}`,
            body: `Dear ${customerName || 'Customer'},\n\nThank you for choosing us.\nWe're pleased to inform you that your event has been successfully created on our platform.`
          });
        }
      }
      navigate('/my-events');
    } catch (error) {
      console.error('Failed to save event:', error);
      setErrors({ submit: 'Failed to save event. Please try again.' });
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans relative">
      {/* Ambient Background */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-20%] right-[-10%] w-[800px] h-[800px] bg-purple-300/30 rounded-full blur-[120px] mix-blend-multiply opacity-100 animate-pulse" />
        <div className="absolute bottom-[-20%] left-[-10%] w-[600px] h-[600px] bg-blue-300/30 rounded-full blur-[100px] mix-blend-multiply opacity-100 animate-pulse" style={{ animationDelay: '2s' }} />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
      </div>

      <Sidebar />
      
      <div className="flex-1 flex flex-col h-full overflow-hidden relative z-10">
        <header className="flex-shrink-0 bg-white/70 backdrop-blur-md border-b border-white/20 z-20 sticky top-0">
          <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => navigate('/my-events')}
                className="p-2 -ml-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                title="Back to Events"
              >
                <ChevronLeft size={20} />
              </button>
              <div className="text-start">
                <h1 className="text-xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
                  {isEditMode ? t('edit_event_title') : t('add_new_event_title')}
                </h1>
                <p className="text-sm text-slate-500">
                  {isEditMode ? t('edit_event_subtitle') : t('add_new_event_subtitle')}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3 self-end sm:self-auto">
              <button 
                onClick={() => navigate('/my-events')} 
                className="text-sm font-semibold text-slate-500 hover:text-slate-800 px-4 py-2 rounded-lg hover:bg-slate-100/50 transition-colors"
              >
                {t('cancel')}
              </button>
              <Button
                className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-2.5 rounded-xl shadow-lg shadow-slate-200 hover:shadow-xl transition-all duration-300"
                onClick={handleSave}
                isLoading={isSaving}
              >
                {isEditMode ? (
                  <span className="flex items-center gap-2">{t('save_changes')} <Save size={16} className={isRTL ? "order-first" : ""} /></span>
                ) : (
                  <span className="flex items-center gap-2">{t('add_event_btn')} <ArrowRight size={16} className={cn(isRTL ? "mr-2 rotate-180" : "ml-2")} /></span>
                )}
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto custom-scrollbar p-6">
          <motion.div 
            className="max-w-7xl mx-auto pb-12 space-y-8"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            {/* Client Details Section */}
            <motion.div 
              variants={itemVariants}
              className="group bg-white/80 backdrop-blur-xl rounded-2xl border border-white/40 p-6 sm:p-8 shadow-xl shadow-slate-200/40 hover:shadow-2xl hover:shadow-slate-200/60 transition-all duration-500"
            >
              <div className="flex items-center space-x-4 mb-8">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-100 flex items-center justify-center text-emerald-600 shadow-inner">
                  <User size={24} />
                </div>
                <div className="text-start">
                  <h2 className="text-lg font-bold text-slate-900">{t('client_details')}</h2>
                  <p className="text-sm text-slate-500 mt-1 font-medium">{t('client_details_desc')}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <FieldLabel>{t('customer_name')}</FieldLabel>
                  <Input
                    placeholder="e.g. Sarah Jenkins"
                    value={customerName}
                    error={errors.customerName}
                    onChange={(e) => { setCustomerName(e.target.value); clearError('customerName'); }}
                    leftIcon={<User size={18} className="text-slate-400" />}
                    className="bg-slate-50/50 border-slate-200 focus:bg-white transition-all h-11"
                  />
                </div>
                <div>
                  <FieldLabel>{t('customer_email')}</FieldLabel>
                  <Input
                    type="email"
                    placeholder="e.g. sarah@example.com"
                    value={customerEmail}
                    error={errors.customerEmail}
                    onChange={(e) => { setCustomerEmail(e.target.value); clearError('customerEmail'); }}
                    leftIcon={<Mail size={18} className="text-slate-400" />}
                    className="bg-slate-50/50 border-slate-200 focus:bg-white transition-all h-11"
                  />
                </div>
              </div>
            </motion.div>

            {/* Event Details Section */}
            <motion.div 
              variants={itemVariants}
              className="group bg-white/80 backdrop-blur-xl rounded-2xl border border-white/40 p-6 sm:p-8 shadow-xl shadow-slate-200/40 hover:shadow-2xl hover:shadow-slate-200/60 transition-all duration-500"
            >
              <div className="flex items-center space-x-4 mb-8">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center text-blue-600 shadow-inner">
                  <Calendar size={24} />
                </div>
                <h2 className="text-lg font-bold text-slate-900">{t('event_details')}</h2>
              </div>
              
              <div className="space-y-8">
                <div className="text-start">
                  <FieldLabel>{t('event_cover')}</FieldLabel>
                  <div 
                    className={cn(
                      "group/upload mt-2 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 h-[240px] relative overflow-hidden",
                      coverUpload.isDragging 
                        ? "border-blue-500 bg-blue-50/50 scale-[1.01]" 
                        : "border-slate-300 hover:border-slate-400 hover:bg-slate-50/50",
                      coverUpload.preview 
                        ? "border-none p-0" 
                        : "bg-slate-50/30"
                    )} 
                    {...coverUpload.dragHandlers} 
                    onClick={() => !coverUpload.preview && coverUpload.openFilePicker()}
                  >
                    <input type="file" className="hidden" ref={coverUpload.inputRef} accept="image/*" onChange={coverUpload.handleInputChange} />
                    
                    {coverUpload.preview ? (
                      <>
                        <motion.img 
                          initial={{ scale: 1.1, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          src={coverUpload.preview} 
                          alt="Cover Preview" 
                          className="w-full h-full object-cover absolute inset-0 rounded-2xl" 
                        />
                        <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover/upload:opacity-100 transition-all duration-300 flex items-center justify-center backdrop-blur-sm rounded-2xl">
                          <button 
                            onClick={(e) => { e.stopPropagation(); coverUpload.removeFile(); }} 
                            className="px-6 py-2.5 bg-white rounded-full text-red-600 hover:bg-red-50 hover:scale-105 active:scale-95 transition-all flex items-center text-xs font-bold uppercase tracking-wider shadow-lg"
                          >
                            <X size={16} className="mr-2" />
                            {t('remove')}
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center space-y-4">
                        <div className="w-16 h-16 bg-white rounded-full border border-slate-200 shadow-lg shadow-slate-100 flex items-center justify-center text-slate-400 group-hover/upload:scale-110 group-hover/upload:border-blue-200 group-hover/upload:text-blue-500 transition-all duration-300">
                          <Upload size={24} />
                        </div>
                        <div className="space-y-1">
                          <p className="text-base font-semibold text-slate-700">{t('click_upload')}</p>
                          <p className="text-xs text-slate-400 font-medium uppercase tracking-wide">SVG, PNG, JPG (Max 5MB)</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <FieldLabel>{t('event_name')}</FieldLabel>
                  <Input
                    placeholder="e.g. Annual Tech Summit 2025"
                    value={title}
                    error={errors.title}
                    onChange={(e) => { setTitle(e.target.value); clearError('title'); }}
                    className="h-12 bg-slate-50/50 border-slate-200 focus:bg-white text-lg font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <FieldLabel>{t('event_date')} <span className="text-red-500">*</span></FieldLabel>
                    <Input 
                      type="date" 
                      value={date} 
                      error={errors.date} 
                      onChange={(e) => { setDate(e.target.value); clearError('date'); }} 
                      className="cursor-pointer h-11 bg-slate-50/50 border-slate-200 focus:bg-white" 
                      onClick={(e) => { try { if ('showPicker' in e.currentTarget) { (e.currentTarget as any).showPicker(); } } catch (err) { } }} 
                    />
                  </div>
                  <div>
                    <FieldLabel>{t('event_type')}</FieldLabel>
                    <Select 
                      value={type} 
                      onChange={(e) => setType(e.target.value)} 
                      options={[
                        { label: 'Conference', value: 'conference' }, 
                        { label: 'Wedding', value: 'wedding' }, 
                        { label: 'Party', value: 'party' }, 
                        { label: 'Workshop', value: 'workshop' }
                      ]}
                      className="h-11 bg-slate-50/50 border-slate-200 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <FieldLabel optional>{t('description_label')}</FieldLabel>
                  <TextArea 
                    placeholder="Add a brief description about the event..." 
                    className="min-h-[120px] bg-slate-50/50 border-slate-200 focus:bg-white resize-none" 
                    value={description} 
                    onChange={(e) => setDescription(e.target.value)} 
                  />
                </div>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent my-10" />

              {/* Branding Section */}
              <div className="flex flex-col gap-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4 text-start">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
                      <ImageIcon size={20} />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{t('branding')}</h3>
                      <p className="text-sm text-slate-500 mt-0.5">{t('branding_desc')}</p>
                    </div>
                  </div>
                  <Switch checked={isBrandingEnabled} onCheckedChange={(checked) => { setIsBrandingEnabled(checked); if (!checked) { setSelectedBrandingId(''); clearError('branding'); } }} />
                </div>

                <AnimatePresence>
                  {isBrandingEnabled && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="bg-slate-50/80 rounded-xl border border-slate-200/80 p-6 text-start overflow-hidden"
                    >
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">{t('select_brand_identity')}</h4>
                      
                      {availableBranding.length === 0 ? (
                        <div className="text-center py-8 bg-white rounded-xl border border-dashed border-slate-200">
                          <p className="text-sm text-slate-500 mb-4 font-medium">{t('no_branding_profiles')}</p>
                          <Button onClick={() => setIsAddBrandingModalOpen(true)} variant="outline" className="text-xs h-9 px-4 rounded-lg bg-white hover:bg-slate-50">
                            {t('add_new_branding')}
                          </Button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {availableBranding.map(brand => (
                            <div 
                              key={brand.id} 
                              onClick={() => { setSelectedBrandingId(brand.id); clearError('branding'); }} 
                              className={cn(
                                "flex items-center p-3 rounded-xl border cursor-pointer transition-all relative group",
                                selectedBrandingId === brand.id 
                                  ? "bg-white border-purple-500 shadow-md ring-1 ring-purple-500/20" 
                                  : "bg-white border-slate-200 hover:border-slate-300 hover:shadow-md"
                              )}
                            >
                              <div className={cn("w-12 h-12 rounded-lg bg-slate-100 border border-slate-100 flex items-center justify-center overflow-hidden flex-shrink-0", isRTL ? "ml-3" : "mr-3")}>
                                {brand.logo ? <img src={brand.logo} alt={brand.name} className="w-full h-full object-contain" /> : <Layout size={20} className="text-slate-400" />}
                              </div>
                              <span className="text-sm font-bold text-slate-700 truncate flex-1">{brand.name}</span>
                              {selectedBrandingId === brand.id && (
                                <div className={cn("absolute top-2 bg-purple-500 rounded-full p-1", isRTL ? "left-2" : "right-2")}>
                                  <Check size={10} className="text-white" strokeWidth={3} />
                                </div>
                              )}
                            </div>
                          ))}
                          <button 
                            onClick={() => setIsAddBrandingModalOpen(true)} 
                            className="flex items-center justify-center p-3 rounded-xl border-2 border-dashed border-slate-200 bg-white/50 hover:bg-white hover:border-slate-300 hover:shadow-sm transition-all group h-[74px]"
                          >
                            <Plus size={18} className={cn("text-slate-400 group-hover:text-slate-600 transition-colors", isRTL ? "ml-2" : "mr-2")} />
                            <span className="text-xs font-bold text-slate-500 group-hover:text-slate-700 uppercase tracking-widest transition-colors">{t('add_new_branding')}</span>
                          </button>
                        </div>
                      )}
                      
                      {errors.branding && <p className="text-sm font-medium text-red-500 mt-3 flex items-center gap-1"><Info size={14}/> {errors.branding}</p>}
                      <div className="mt-4 p-3 bg-blue-50/50 rounded-lg border border-blue-100/50 flex items-start gap-2">
                         <Shield size={14} className="text-blue-500 mt-0.5 flex-shrink-0" />
                         <p className="text-[11px] text-slate-500 font-medium leading-relaxed">{t('branding_watermark_note')}</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            {/* Configuration Section */}
            <motion.div variants={itemVariants}>
              <div className="flex items-center space-x-4 mb-6">
                <div className="w-10 h-10 rounded-xl bg-slate-200/50 flex items-center justify-center text-slate-600">
                  <Shield size={20} />
                </div>
                <h2 className="text-lg font-bold text-slate-900">{t('configuration')}</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6 border-white/40 bg-white/60 backdrop-blur-md shadow-sm hover:shadow-md transition-all text-start group">
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                      <Globe size={20} />
                    </div>
                    <Switch checked={isPublicVisible} onCheckedChange={setIsPublicVisible} />
                  </div>
                  <div className="mt-2">
                    <h4 className="font-bold text-sm text-slate-900">{t('public_visibility')}</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{t('public_visibility_desc')}</p>
                  </div>
                </Card>
                <Card className="p-6 border-white/40 bg-white/60 backdrop-blur-md shadow-sm hover:shadow-md transition-all text-start group">
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-10 h-10 bg-green-50 rounded-full flex items-center justify-center text-green-600 group-hover:scale-110 transition-transform">
                      <Smartphone size={20} />
                    </div>
                    <div className="flex space-x-2">
                      <span className="text-[10px] font-bold px-2 py-1 rounded-md border border-slate-200 text-slate-400 bg-white">WA</span>
                      <span className="text-[10px] font-bold px-2 py-1 rounded-md bg-blue-50 text-blue-600 border border-blue-100">Email</span>
                    </div>
                  </div>
                  <div className="mt-2">
                    <h4 className="font-bold text-sm text-slate-900">{t('notifications')}</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{t('notifications_desc')} Currently: WhatsApp OFF, Email ON.</p>
                  </div>
                </Card>
              </div>
            </motion.div>

            {/* Security Section */}
            <motion.div variants={itemVariants}>
              <Card className="p-6 sm:p-8 border-white/40 bg-white/80 backdrop-blur-xl shadow-xl shadow-slate-200/40">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center space-x-4 text-start">
                    <div className="w-12 h-12 rounded-2xl bg-orange-50 flex items-center justify-center text-orange-500 shadow-sm">
                      <Lock size={24} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{t('security_pins')}</h3>
                      <p className="text-sm text-slate-500 mt-1">{t('security_pins_desc')}</p>
                    </div>
                  </div>
                  <Switch checked={isSecurityEnabled} onCheckedChange={setIsSecurityEnabled} />
                </div>
                
                <AnimatePresence>
                  <motion.div 
                    className={cn("grid grid-cols-1 md:grid-cols-2 gap-8 transition-all duration-300", !isSecurityEnabled && "opacity-50 grayscale pointer-events-none blur-[1px]")}
                  >
                    <div className="text-start">
                      <FieldLabel>{t('guest_access')}</FieldLabel>
                      <div className="flex items-center space-x-3">
                        <Input
                          value={pinCode}
                          onChange={(e) => setPinCode(e.target.value)}
                          placeholder="Enter PIN"
                          disabled={!isSecurityEnabled}
                          className="font-mono text-center tracking-[0.5em] font-bold text-lg h-12 border-slate-200 focus:border-orange-300 focus:ring-orange-100"
                          maxLength={6}
                        />
                      </div>
                    </div>
                    <div className="text-start">
                      <FieldLabel>{t('full_admin_access')}</FieldLabel>
                      <div className="flex items-center space-x-3 w-full">
                        <div className="h-12 flex-1 px-6 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center font-mono text-sm font-bold text-slate-900 tracking-[0.5em]">3553</div>
                        <button className="h-12 w-12 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 rounded-xl transition-all shadow-sm">
                          <Copy size={20} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </Card>
            </motion.div>
          </motion.div>
        </main>
      </div>

      {/* Comprehensive Add New Branding Modal - Matches Branding Page */}
      <Modal
        isOpen={isAddBrandingModalOpen}
        onClose={() => setIsAddBrandingModalOpen(false)}
        title="Add New Brand Identity"
        className="max-w-7xl w-full h-[90vh]"
        contentClassName="p-0 overflow-hidden flex flex-col"
      >
        <div className="flex flex-col lg:flex-row h-full bg-slate-50 lg:overflow-hidden overflow-y-auto">
          {/* Left Column: Form Configuration */}
          <div className="flex-1 flex flex-col border-r border-slate-200 lg:h-full h-auto bg-slate-50">
            <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-6 sm:p-8 space-y-10 h-auto">
              {/* Section: Watermark & Logo */}
              <div className="space-y-6">
                <div className="text-start">
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600 shadow-sm">
                      <ImageIcon size={18} />
                    </div>
                    Logo & Watermark
                  </h3>
                  <p className="text-sm text-slate-500 ml-11 font-medium">Upload your logo and set watermark position.</p>
                </div>
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex flex-col md:flex-row gap-8">
                    <div className="flex-1">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-3 block text-start">Upload Logo</label>
                      <div
                        className={cn(
                          "w-full aspect-square md:aspect-video border-2 border-dashed rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all group relative bg-slate-50",
                          logoUpload.isDragging ? "border-blue-500 bg-blue-50" : "border-slate-300 hover:border-slate-400 hover:bg-slate-100",
                          logoUpload.preview && "border-solid border-slate-200 bg-white"
                        )}
                        {...logoUpload.dragHandlers}
                        onClick={() => !logoUpload.preview && logoUpload.openFilePicker()}
                      >
                        <input type="file" ref={logoUpload.inputRef} className="hidden" accept="image/*" onChange={logoUpload.handleInputChange} />
                        {logoUpload.preview ? (
                          <div className="relative w-full h-full p-4 flex items-center justify-center">
                            <img src={logoUpload.preview} className="max-w-full max-h-full object-contain" alt="Logo preview" />
                            <button onClick={(e) => { e.stopPropagation(); logoUpload.removeFile(); }} className="absolute top-2 right-2 p-1.5 bg-white text-slate-500 border border-slate-200 rounded-lg hover:text-red-500 transition-colors shadow-sm"><X size={16} /></button>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-3 text-slate-500">
                            <div className="w-12 h-12 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform"><Upload size={20} className="text-slate-400" /></div>
                            <div className="text-center"><p className="text-sm font-semibold text-slate-700">Click to upload</p><p className="text-xs text-slate-400 mt-1">SVG, PNG, JPG (max 2MB)</p></div>
                          </div>
                        )}
                      </div>

                      {/* Logo Controls: Opacity & Size */}
                      <div className="mt-8 pt-6 border-t border-slate-100 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-3">
                            <div className="flex justify-between items-center">
                              <label className="text-[11px] font-bold text-slate-700 uppercase tracking-widest">Logo Opacity</label>
                              <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">{logoOpacity}%</span>
                            </div>
                            <input
                              type="range"
                              min="10" max="100"
                              value={logoOpacity}
                              onChange={(e) => setLogoOpacity(parseInt(e.target.value))}
                              className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                            />
                          </div>
                          <div className="space-y-3">
                            <div className="flex justify-between items-center">
                              <label className="text-[11px] font-bold text-slate-700 uppercase tracking-widest">Logo Size</label>
                              <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">{logoSize}%</span>
                            </div>
                            <input
                              type="range"
                              min="5" max="100"
                              value={logoSize}
                              onChange={(e) => setLogoSize(parseInt(e.target.value))}
                              className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="w-full md:w-48">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-3 block text-start">Logo Position</label>
                      <PositionSelector current={watermarkPosition} onChange={setWatermarkPosition} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section: Brand Identity */}
              <div className="space-y-6">
                <div className="text-start">
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 shadow-sm">
                      <Layout size={18} />
                    </div>
                    Brand Identity
                  </h3>
                  <p className="text-sm text-slate-500 ml-11 font-medium">Configure your brand name and visual assets.</p>
                </div>
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6 relative">
                  <div className={cn("absolute top-6 w-32 z-10 hidden sm:block", isRTL ? "left-6" : "right-6")}>
                    <label className={cn("text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 block", isRTL ? "text-left" : "text-right")}>Text Position</label>
                    <div className={cn("scale-75", isRTL ? "origin-top-left" : "origin-top-right")}><PositionSelector current={detailsPosition} onChange={setDetailsPosition} /></div>
                  </div>
                  <div className={isRTL ? "sm:pl-36" : "sm:pr-36"}>
                    <ModernInput label="Brand Name" value={newBrandName} onChange={(e: any) => setNewBrandName(e.target.value)} placeholder="e.g. Acme Photography" icon={<Layout size={16} />} />
                  </div>
                  <div>
                    <ModernInput label="Website" value={newBrandWebsite} onChange={(e: any) => setNewBrandWebsite(e.target.value)} placeholder="www.example.com" icon={<Globe size={16} />} />
                  </div>

                  {/* Identity Controls: Opacity & Size */}
                  <div className="pt-6 border-t border-slate-100 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <label className="text-[11px] font-bold text-slate-700 uppercase tracking-widest">Identity Opacity</label>
                          <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">{brandOpacity}%</span>
                        </div>
                        <input
                          type="range"
                          min="10" max="100"
                          value={brandOpacity}
                          onChange={(e) => setBrandOpacity(parseInt(e.target.value))}
                          className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                        />
                      </div>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <label className="text-[11px] font-bold text-slate-700 uppercase tracking-widest">Identity Size</label>
                          <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">{brandSize}%</span>
                        </div>
                        <input
                          type="range"
                          min="50" max="150"
                          value={brandSize}
                          onChange={(e) => setBrandSize(parseInt(e.target.value))}
                          className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section: Socials */}
              <div className="space-y-6">
                <div className="text-start">
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center text-purple-600 shadow-sm">
                      <Smartphone size={18} />
                    </div>
                    Social Connections
                  </h3>
                  <p className="text-sm text-slate-500 ml-11 font-medium">Links for client convenience.</p>
                </div>
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <ModernInput label="Instagram" value={newBrandInstagram} onChange={(e: any) => setNewBrandInstagram(e.target.value)} placeholder="@username" icon={<Instagram size={16} />} />
                    <ModernInput label="Facebook" value={newBrandFacebook} onChange={(e: any) => setNewBrandFacebook(e.target.value)} placeholder="Page URL" icon={<Facebook size={16} />} />
                    <ModernInput label="YouTube" value={newBrandYoutube} onChange={(e: any) => setNewBrandYoutube(e.target.value)} placeholder="Channel URL" icon={<Youtube size={16} />} />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-slate-200 bg-white flex items-center justify-end gap-3 z-10 sticky bottom-0 lg:static">
              <button onClick={() => setIsAddBrandingModalOpen(false)} className="text-sm font-medium text-slate-600 hover:text-slate-900 px-4 py-2 rounded-md hover:bg-slate-50 transition-colors">{t('cancel')}</button>
              <Button className="bg-[#0F172A] hover:bg-[#1E293B] text-white px-8 h-11 text-sm font-bold shadow-md rounded-xl" disabled={!newBrandName.trim()} onClick={handleSaveBranding}>Save Branding</Button>
            </div>
          </div>

          {/* Right Column: Live Preview */}
          <div className="w-full lg:w-[480px] bg-white border-l border-slate-200 flex flex-col shadow-[-10px_0_30px_-15px_rgba(0,0,0,0.05)] z-10 h-[500px] lg:h-auto flex-shrink-0">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Live Preview</h3>
            </div>
            <div className="flex-1 p-6 bg-slate-50 flex flex-col gap-6 overflow-y-auto">
              <div className="w-full bg-slate-200 rounded-2xl overflow-hidden shadow-lg border border-slate-200 relative group aspect-[4/5] md:aspect-auto md:h-[500px]">
                <img src="https://images.unsplash.com/photo-1519741497674-611481863552?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80" className="w-full h-full object-cover" alt="Preview" />
                <div className={cn("absolute inset-0 pointer-events-none transition-all duration-500", getGradientClass(detailsPosition))} />

                {/* Watermark Logo */}
                <div className={cn("absolute p-4 transition-all duration-300 pointer-events-none", getAbsolutePosition(watermarkPosition))}>
                  {logoUpload.preview ? (
                    <img
                      src={logoUpload.preview}
                      alt="Watermark"
                      style={{ opacity: logoOpacity / 100, width: `${logoSize * 5}px` }}
                      className="object-contain grayscale-[30%] brightness-110 drop-shadow-md"
                    />
                  ) : (
                    <div className="px-4 py-2 border-2 border-white/40 text-white/50 font-bold text-lg tracking-widest uppercase backdrop-blur-[1px]">{newBrandName || "LOGO"}</div>
                  )}
                </div>

                {/* Info Text */}
                <div className={cn("absolute p-4 text-white space-y-3 transition-all duration-300 flex flex-col w-full max-w-[80%]", getAbsolutePosition(detailsPosition), getTextAlignment(detailsPosition))} style={{ opacity: brandOpacity / 100 }}>
                  <div>
                    <h4 className="font-bold drop-shadow-sm leading-tight" style={{ fontSize: `${(brandSize / 100) * 1.125}rem` }}>{newBrandName || 'Brand Name'}</h4>
                    {newBrandWebsite && <p className="mt-1 font-medium tracking-wide drop-shadow-sm" style={{ fontSize: `${(brandSize / 100) * 0.75}rem`, opacity: 0.8 }}>{newBrandWebsite}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {newBrandInstagram && <div className="p-1.5 bg-white/10 rounded-full border border-white/5"><Instagram size={12} /></div>}
                    {newBrandFacebook && <div className="p-1.5 bg-white/10 rounded-full border border-white/5"><Facebook size={12} /></div>}
                    {newBrandYoutube && <div className="p-1.5 bg-white/10 rounded-full border border-white/5"><Youtube size={12} /></div>}
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 p-4 bg-blue-50 rounded-xl border border-blue-100 text-blue-800 text-start">
                <Info size={16} className="mt-0.5 flex-shrink-0" />
                <p className="text-xs leading-relaxed">Position your branding assets independently for the client gallery cover view.</p>
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default CreateEventPage;
