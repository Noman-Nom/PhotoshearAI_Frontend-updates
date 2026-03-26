
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Plus,
  Camera,
  Building,
  Heart,
  Star,
  Cloud,
  Check,
  X,
  User,
  Save,
  Users,
  Search,
  UserMinus,
  UserPlus,
  Globe,
  Clock,
  DollarSign,
  Palette,
  Image as ImageIcon,
  Layout,
  Upload
} from 'lucide-react';
import { useWorkspace } from '../../../contexts/WorkspaceContext';
import { useAuth } from '../../../contexts/AuthContext';
import { useTeam } from '../../../contexts/TeamContext';
import { useTranslation } from '../../../contexts/LanguageContext';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Card } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import { cn } from '../../../utils/cn';
import { uploadAsset } from '../../../utils/api';
import { workspaceApi } from '../../../services/workspaceApi';

const THEMES = [
  { id: 'ocean', name: 'Ocean', color: 'bg-indigo-500', ring: 'ring-indigo-500', bgSoft: 'bg-indigo-50', text: 'text-indigo-600' },
  { id: 'forest', name: 'Forest', color: 'bg-emerald-500', ring: 'ring-emerald-500', bgSoft: 'bg-emerald-50', text: 'text-emerald-600' },
  { id: 'sunset', name: 'Sunset', color: 'bg-orange-600', ring: 'ring-orange-600', bgSoft: 'bg-orange-50', text: 'text-orange-600' },
  { id: 'bloom', name: 'Bloom', color: 'bg-fuchsia-500', ring: 'ring-fuchsia-500', bgSoft: 'bg-fuchsia-50', text: 'text-fuchsia-600' },
];

const ICONS = [
  { id: 'camera', icon: Camera, label: 'Protography' },
  { id: 'building', icon: Building, label: 'Agency' },
  { id: 'heart', icon: Heart, label: 'Wedding' },
  { id: 'star', icon: Star, label: 'Premium' },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 100,
      damping: 15
    }
  }
};

const CreateWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const workspaceId = searchParams.get('id');
  const isEditMode = !!workspaceId;

  const { workspaces, createWorkspace, updateWorkspace, addWorkspaceMember, removeWorkspaceMember, getWorkspaceMembers } = useWorkspace();
  const { user } = useAuth();
  const { members, updateMember } = useTeam();
  const { t, isRTL } = useTranslation();

  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [url, setUrl] = useState('');
  const [studioType, setStudioType] = useState('Wedding Photography');
  const [timezone, setTimezone] = useState('Pacific Standard Time (PST)');
  const [currency, setCurrency] = useState('USD ($)');

  const [activeTheme, setActiveTheme] = useState('ocean');
  const [activeIcon, setActiveIcon] = useState('camera');
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoAssetUrl, setLogoAssetUrl] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  const [settings, setSettings] = useState({
    photoGallery: true,
    qrSharing: true,
    downloadProtection: false,
    clientComments: false,
  });

  // Team Selection State
  const [selectedMemberIds, setSelectedMemberIds] = useState<Set<string>>(new Set());
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize form and selected members in Edit Mode--
  useEffect(() => {
    const loadWorkspaceData = async () => {
      if (isEditMode && workspaceId) {
        const workspace = workspaces.find(w => w.id === workspaceId);
        if (workspace) {
          setName(workspace.name);
          setUrl(workspace.url || '');
          setStudioType(workspace.studioType || 'Wedding Photography');
          setTimezone(workspace.timezone || 'Pacific Standard Time (PST)');
          setCurrency(workspace.currency || 'USD ($)');
          setActiveTheme(workspace.colorTheme || 'ocean');
          setActiveIcon(workspace.iconType || 'camera');
          setLogoPreview(workspace.logo || null);
          setLogoAssetUrl(workspace.logo || null);
          if (workspace.settings) {
            setSettings(workspace.settings);
          }

          // Fetch workspace members from API
          try {
            const workspaceMembers = await getWorkspaceMembers(workspaceId);
            const memberIds = workspaceMembers.map(m => m.member_id);
            setSelectedMemberIds(new Set(memberIds));
          } catch (error) {
            console.error('Error loading workspace members:', error);
          }
        }
      } else if (user) {
        // In Create Mode, ensure the owner is selected
        const owner = members.find(m => m.email === user.email);
        if (owner) {
          setSelectedMemberIds(new Set([owner.id]));
        }
      }
    };

    loadWorkspaceData();
  }, [isEditMode, workspaceId, workspaces, members, user, getWorkspaceMembers]);

  const slugify = (text: string) => {
    return text
      .toString()
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^\w-]+/g, '')
      .replace(/--+/g, '-');
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setName(newName);
    setNameError(''); // Clear error on change
    if (!isEditMode) {
      setUrl(slugify(newName));
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Set preview immediately for better UX
    const reader = new FileReader();
    reader.onloadend = () => {
      setLogoPreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Store file for upload on save
    setLogoFile(file);

    // Optionally upload immediately (uncomment if you want immediate upload)
    // setIsUploadingLogo(true);
    // try {
    //   const result = await uploadAsset({
    //     filename: file.name,
    //     content_type: file.type,
    //     asset_type: 'logo',
    //     workspace_id: isEditMode ? workspaceId : null
    //   }, file);
    //   setLogoAssetUrl(result.asset_url);
    // } catch (error) {
    //   console.error('Error uploading logo:', error);
    //   alert('Failed to upload logo. Please try again.');
    // } finally {
    //   setIsUploadingLogo(false);
    // }
  };

  const handleSave = async () => {
    if (!name) return;

    // Check for duplicate name
    const isDuplicate = workspaces.some(ws =>
      ws.name.toLowerCase() === name.toLowerCase() &&
      (!isEditMode || ws.id !== workspaceId)
    );

    if (isDuplicate) {
      setNameError('A workspace with this name already exists. Please choose a different name.');
      return;
    }

    try {
      // Upload logo to S3 if a new file was selected
      let finalLogoUrl = logoAssetUrl;
      if (logoFile) {
        setIsUploadingLogo(true);
        try {
          const uploadResult = await uploadAsset({
            filename: logoFile.name,
            content_type: logoFile.type,
            asset_type: 'logo',
            workspace_id: isEditMode ? workspaceId : null
          }, logoFile);
          finalLogoUrl = uploadResult.asset_url;
        } catch (uploadError) {
          console.error('Error uploading logo:', uploadError);
          alert('Failed to upload logo. Saving workspace without logo.');
          finalLogoUrl = null;
        } finally {
          setIsUploadingLogo(false);
        }
      }

      const workspaceData = {
        name,
        description: `Workspace for ${studioType}`,
        url,
        studioType,
        timezone,
        currency,
        colorTheme: activeTheme,
        logo: finalLogoUrl || undefined,
        settings,
        status: 'Active' as const,
        iconType: activeIcon as any
      };

      let savedWorkspaceId = workspaceId;

      if (isEditMode && workspaceId) {
        await updateWorkspace(workspaceId, workspaceData);
      } else {
        await createWorkspace(workspaceData);
        // Get the newly created workspace ID by fetching updated list
        const updatedWorkspaces = await workspaceApi.list({ page: 1, page_size: 100 });
        const newWorkspace = updatedWorkspaces.items.find(w => w.name === name);
        savedWorkspaceId = newWorkspace?.id || null;
      }

      // Sync workspace members via API
      if (savedWorkspaceId) {
        try {
          // Get current members from API
          const currentMembers = await getWorkspaceMembers(savedWorkspaceId);
          const currentMemberIds = new Set(currentMembers.map(m => m.member_id));

          // Add new members
          for (const memberId of selectedMemberIds) {
            if (!currentMemberIds.has(memberId)) {
              try {
                await addWorkspaceMember(savedWorkspaceId, memberId);
              } catch (err) {
                console.error(`Failed to add member ${memberId}:`, err);
              }
            }
          }

          // Remove members that were deselected
          for (const currentMemberId of currentMemberIds) {
            if (!selectedMemberIds.has(currentMemberId)) {
              try {
                await removeWorkspaceMember(savedWorkspaceId, currentMemberId);
              } catch (err) {
                console.error(`Failed to remove member ${currentMemberId}:`, err);
              }
            }
          }
        } catch (err) {
          console.error('Error syncing workspace members:', err);
        }
      }

      navigate('/workspaces');
    } catch (error) {
      console.error('Error saving workspace:', error);
      // Error is already handled in the context
    }
  };

  const toggleSetting = (key: keyof typeof settings) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleMemberSelection = (id: string) => {
    setSelectedMemberIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        // Don't allow removing the owner/user from their own workspace being created
        const member = members.find(m => m.id === id);
        if (member?.isOwner || member?.email === user?.email || member?.role === 'Owner' || member?.role === 'SuperAdmin / Owner') return prev;
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const filteredPool = useMemo(() => {
    return members.filter(m =>
      `${m.firstName} ${m.lastName}`.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.email.toLowerCase().includes(memberSearch.toLowerCase())
    );
  }, [members, memberSearch]);

  const selectedMembersList = useMemo(() => {
    return members.filter(m => selectedMemberIds.has(m.id));
  }, [members, selectedMemberIds]);

  const companyUrlPrefix = user?.companyUrl ? `${user.companyUrl}.fotoshareai.com/` : 'fotoshare.com/';

  return (
    <motion.div 
      initial="hidden" 
      animate="visible" 
      variants={containerVariants}
      className="min-h-screen bg-slate-50 font-sans pb-32 md:pb-20 overflow-x-hidden relative"
    >
      {/* Background decoration */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-20%] right-[-10%] w-[800px] h-[800px] bg-purple-300/30 rounded-full blur-[120px] mix-blend-multiply opacity-100 animate-pulse" />
        <div className="absolute bottom-[-20%] left-[-10%] w-[600px] h-[600px] bg-blue-300/30 rounded-full blur-[100px] mix-blend-multiply opacity-100 animate-pulse" style={{ animationDelay: '2s' }} />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 md:py-12 relative z-10">

        <motion.div variants={itemVariants} className="flex flex-col mb-10">
          <button
            onClick={() => navigate('/workspaces')}
            className="flex items-center text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors mb-6 group w-fit"
          >
            <div className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center mr-3 group-hover:border-slate-400 group-hover:-translate-x-1 transition-all shadow-sm">
               <ArrowLeft size={14} />
            </div>
            <span className="uppercase tracking-widest font-black">{t('back_to_workspaces')}</span>
          </button>
          
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600 shadow-xl shadow-indigo-200 flex items-center justify-center text-white">
              <Building size={32} />
            </div>
            <div className="text-start">
              <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
                {isEditMode ? t('edit_workspace') : 'Create New Workspace'}
              </h1>
              <p className="text-sm font-medium text-slate-500 mt-1">
                {t('workspace_config_desc')}
              </p>
            </div>
          </div>
        </motion.div>

        <div className="space-y-8">
          {/* Basic Info Section */}
          <SectionCard
            title={t('section_basic_info')}
            subtitle="Public identification details for this studio"
            icon={<Globe size={20} className="text-blue-500" />}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="md:col-span-1">
                <Input
                  label={t('workspace_name')}
                  placeholder="E.g., Jenna's Wedding Shoots"
                  value={name}
                  onChange={handleNameChange}
                  error={nameError}
                  className="text-sm font-bold h-12"
                />
              </div>
              <div className="md:col-span-1 text-start">
                <label className="text-xs font-bold text-slate-700 mb-2 block uppercase tracking-wider">{t('workspace_url')}</label>
                <div className={cn("flex group focus-within:ring-2 focus-within:ring-indigo-500/20 rounded-xl transition-all", isRTL && "flex-row-reverse")}>
                  <div className={cn(
                    "flex items-center px-4 border border-slate-200 bg-slate-50/80 text-slate-500 text-xs font-mono font-medium",
                    isRTL ? "border-l-0 rounded-r-xl" : "border-r-0 rounded-l-xl"
                  )}>
                    {companyUrlPrefix}
                  </div>
                  <input
                    type="text"
                    dir="ltr"
                    className={cn(
                      "flex-1 h-12 border border-slate-200 bg-white px-4 text-sm font-bold text-slate-900 focus:outline-none focus:border-slate-400 transition-all placeholder:text-slate-300",
                      isRTL ? "rounded-l-xl text-right border-r-0" : "rounded-r-xl text-left border-l-0"
                    )}
                    placeholder="slug"
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-8">
              <Select
                label={t('studio_type')}
                value={studioType}
                onChange={e => setStudioType(e.target.value)}
                options={[
                  { label: t('all'), value: 'Wedding Photography' },
                  { label: 'Commercial Studio', value: 'Commercial' },
                  { label: 'Portrait Studio', value: 'Portrait' },
                ]}
                className="font-bold h-12"
              />
              <Select
                label={t('timezone')}
                value={timezone}
                onChange={e => setTimezone(e.target.value)}
                options={[
                  { label: 'PST (UTC-8)', value: 'Pacific Standard Time (PST)' },
                  { label: 'EST (UTC-5)', value: 'Eastern Standard Time (EST)' },
                  { label: 'CET (UTC+1)', value: 'Central European Time (CET)' },
                ]}
                className="font-bold h-12"
              />
              <Select
                label={t('currency')}
                value={currency}
                onChange={e => setCurrency(e.target.value)}
                options={[
                  { label: 'USD ($)', value: 'USD ($)' },
                  { label: 'EUR (€)', value: 'EUR (€)' },
                  { label: 'GBP (£)', value: 'GBP (£)' },
                ]}
                className="font-bold h-12"
              />
            </div>
          </SectionCard>

          {/* Team Members Section */}
          <SectionCard
            title={t('section_team_members')}
            subtitle="Manage organization staff access for this studio"
            icon={<Users size={20} className="text-purple-500" />}
            action={
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsMemberModalOpen(true)}
                className="bg-slate-900 hover:bg-slate-800 text-white text-[10px] h-9 rounded-lg px-4 font-black uppercase tracking-widest transition-all shadow-lg shadow-slate-900/10 flex items-center gap-2"
              >
                <Plus size={14} strokeWidth={3} />
                {t('add_member')}
              </motion.button>
            }
          >
            <div className="space-y-3 mt-2">
              <AnimatePresence>
              {selectedMembersList.map(member => (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  key={member.id} 
                  className="flex items-center justify-between p-4 bg-white border border-slate-100 rounded-2xl group transition-all hover:border-slate-200 hover:shadow-md"
                >
                  <div className="flex items-center gap-4">
                    <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-black shadow-sm flex-shrink-0 border-2 border-white ring-1 ring-slate-100", member.avatarColor || 'bg-slate-100 text-slate-500')}>
                      {member.initials}
                    </div>
                    <div className="flex flex-col text-start">
                      <div className="text-sm font-bold text-slate-900 leading-tight uppercase tracking-tight mb-1">{member.firstName} {member.lastName}</div>
                      <div className="flex items-center gap-2">
                         <span className="text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-0.5 rounded border border-slate-100 uppercase tracking-wider">{member.role}</span>
                         <span className="text-[10px] text-slate-400 font-medium">{member.email}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {member.role === 'Owner' || member.isOwner || member.role === 'SuperAdmin / Owner' ? (
                      <span className="px-3 py-1 bg-slate-900 text-white text-[9px] font-black rounded-lg uppercase tracking-widest flex items-center gap-1">
                        <User size={10} strokeWidth={3} /> Owner
                      </span>
                    ) : (
                      <motion.button
                        whileHover={{ scale: 1.1, backgroundColor: '#FEF2F2', color: '#EF4444' }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => toggleMemberSelection(member.id)}
                        className="p-2 text-slate-300 rounded-xl transition-all"
                        title="Remove member"
                      >
                        <UserMinus size={18} />
                      </motion.button>
                    )}
                  </div>
                </motion.div>
              ))}
              </AnimatePresence>
              
              {selectedMembersList.length === 0 && (
                <div className="py-12 text-center text-slate-300 border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                  <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4 text-slate-300">
                     <Users size={32} />
                  </div>
                  <p className="text-xs font-black uppercase tracking-widest text-slate-400">No team members assigned</p>
                  <p className="text-[10px] text-slate-400 font-medium mt-1">Click the button above to add members</p>
                </div>
              )}
            </div>
          </SectionCard>

          {/* Visual Branding Section */}
          <SectionCard 
            title={t('section_visual_branding')}
            subtitle="Customize the look and feel of your studio interface"
            icon={<Palette size={20} className="text-pink-500" />}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-16">
              <div className="text-start">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 block flex items-center gap-2">
                   Color Theme
                   <div className="h-px bg-slate-100 flex-1"></div>
                </label>
                <div className="flex flex-wrap gap-5">
                  {THEMES.map(theme => (
                    <div key={theme.id} className="flex flex-col items-center gap-2">
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setActiveTheme(theme.id)}
                        className={cn(
                          "w-14 h-14 rounded-2xl transition-all relative overflow-hidden group shadow-lg",
                          theme.color,
                          activeTheme === theme.id ? `ring-4 ring-offset-2 ${theme.ring} ring-offset-white` : "opacity-80 hover:opacity-100 hover:shadow-xl"
                        )}
                      >
                        {activeTheme === theme.id && (
                          <motion.div 
                            initial={{ scale: 0 }} 
                            animate={{ scale: 1 }}
                            className="absolute inset-0 flex items-center justify-center bg-black/20"
                          >
                            <Check size={24} className="text-white stroke-[3px]" />
                          </motion.div>
                        )}
                      </motion.button>
                      <span className={cn("text-[10px] font-black uppercase tracking-wide", activeTheme === theme.id ? "text-slate-900" : "text-slate-400")}>{theme.name}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-start">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 block flex items-center gap-2">
                   Icon Set
                   <div className="h-px bg-slate-100 flex-1"></div>
                </label>
                <div className="flex flex-wrap gap-4">
                  {ICONS.map(item => {
                    const Icon = item.icon;
                    const isActive = activeIcon === item.id;
                    return (
                      <motion.button
                        key={item.id}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setActiveIcon(item.id)}
                        className={cn(
                          "w-14 h-14 rounded-2xl flex items-center justify-center transition-all border-2",
                          isActive ? "bg-white border-slate-900 text-slate-900 shadow-lg shadow-slate-200 scale-105" : "bg-white border-slate-100 text-slate-400 hover:text-slate-600 hover:border-slate-300"
                        )}
                      >
                        <Icon size={24} strokeWidth={isActive ? 2.5 : 2} />
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-10 text-start">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 block flex items-center gap-2">
                   Studio Logo
                   <div className="h-px bg-slate-100 flex-1"></div>
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="relative overflow-hidden border-2 border-dashed border-slate-200 rounded-3xl p-10 flex flex-col items-center justify-center text-center bg-slate-50/50 hover:bg-indigo-50/30 hover:border-indigo-200 transition-all cursor-pointer group"
              >
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleLogoUpload} />
                {logoPreview ? (
                  <div className="relative p-2">
                    <div className="w-48 h-32 relative flex items-center justify-center">
                      <img src={logoPreview} className="max-w-full max-h-full object-contain filter drop-shadow-lg" alt="Preview" />
                    </div>
                    <motion.button 
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      onClick={(e) => { e.stopPropagation(); setLogoPreview(null); }} 
                      className="absolute -top-4 -right-4 bg-white text-red-500 border border-red-100 rounded-full p-2 shadow-lg hover:bg-red-50"
                    >
                      <X size={16} strokeWidth={3} />
                    </motion.button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-slate-100 flex items-center justify-center text-slate-300 group-hover:text-indigo-500 group-hover:border-indigo-100 group-hover:shadow-indigo-100 group-hover:scale-110 transition-all mb-4">
                      <Upload size={28} />
                    </div>
                    <p className="text-sm font-bold text-slate-700">{t('logo_upload_desc').split(' or ')[0]} {t('or')} <span className="text-indigo-600 underline decoration-2 underline-offset-2">{t('logo_upload_desc').split(' or ')[1]}</span></p>
                    <p className="text-[10px] text-slate-400 mt-2 uppercase font-black tracking-widest bg-slate-100 px-3 py-1 rounded-full">{t('logo_upload_meta')}</p>
                  </div>
                )}
              </div>
            </div>
          </SectionCard>

          <motion.div variants={itemVariants} className="mt-12 pt-8 border-t border-slate-200/60 flex flex-col sm:flex-row items-center justify-between gap-4">
             <button
              onClick={() => navigate('/workspaces')}
              className="text-[11px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-700 px-6 h-11 transition-colors hover:bg-slate-100 rounded-xl"
            >
              {t('cancel')}
            </button>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Button
                onClick={handleSave}
                disabled={isUploadingLogo}
                className="bg-slate-900 hover:bg-slate-800 text-white h-14 rounded-xl shadow-xl shadow-slate-900/20 font-black text-[11px] uppercase tracking-widest px-10 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:-translate-y-1"
              >
                {isUploadingLogo ? (
                   <span className="flex items-center gap-2"><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Uploading Logo...</span>
                ) : (
                   <span className="flex items-center gap-2">{isEditMode ? t('update_studio') : t('create_studio')} <ArrowLeft className="rotate-180" size={14} strokeWidth={3} /></span>
                )}
              </Button>
            </div>
          </motion.div>
        </div>

        {/* Member Selection Modal */}
        <Modal
          isOpen={isMemberModalOpen}
          onClose={() => setIsMemberModalOpen(false)}
          title="Add Team Members"
          className="max-w-2xl w-full"
          contentClassName="p-0 overflow-hidden"
        >
          <div className="bg-white flex flex-col h-[600px] text-start">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50">
              <div className="relative group">
                <Search className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors" size={18} />
                <input
                  type="text"
                  placeholder="Search by name or email..."
                  value={memberSearch}
                  onChange={e => setMemberSearch(e.target.value)}
                  className="w-full ps-12 pe-4 py-4 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-slate-900 focus:ring-4 focus:ring-slate-900/5 transition-all outline-none text-start shadow-sm"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
              {filteredPool.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-60">
                  <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                     <Search size={24} />
                  </div>
                  <p className="text-[11px] font-black uppercase tracking-widest">No members found</p>
                </div>
              ) : filteredPool.map(member => {
                const isSelected = selectedMemberIds.has(member.id);
                const isOwnerMember = member.role === 'Owner' || member.isOwner || member.role === 'SuperAdmin / Owner' || member.email === user?.email;

                return (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={member.id}
                    onClick={() => toggleMemberSelection(member.id)}
                    className={cn(
                      "flex items-center justify-between p-4 m-2 rounded-2xl border cursor-pointer transition-all",
                      isSelected ? "bg-indigo-50/50 border-indigo-200" : "bg-white border-transparent hover:bg-slate-50"
                    )}
                  >
                    <div className="flex items-center gap-4 text-start">
                      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-xs font-black shadow-sm border border-slate-100", member.avatarColor || 'bg-slate-100 text-slate-500')}>
                        {member.initials}
                      </div>
                      <div className="min-w-0">
                        <h4 className={cn("text-sm font-bold truncate uppercase tracking-tight mb-0.5", isSelected ? "text-indigo-900" : "text-slate-900")}>{member.firstName} {member.lastName}</h4>
                        <div className="flex items-center gap-2">
                           <span className={cn("text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded", isSelected ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-500")}>{member.role}</span>
                           <span className="text-[10px] text-slate-400 font-medium truncate">{member.email}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isOwnerMember ? (
                        <div className="px-3 py-1.5 bg-slate-100 text-slate-500 text-[10px] font-black uppercase rounded-lg tracking-widest flex items-center gap-1">
                          <User size={12} /> Owner
                        </div>
                      ) : isSelected ? (
                        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center shadow-lg shadow-indigo-200">
                          <Check size={14} strokeWidth={4} />
                        </motion.div>
                      ) : (
                        <div className="w-8 h-8 bg-white border border-slate-200 text-slate-300 rounded-full flex items-center justify-center group-hover:border-slate-300">
                          <Plus size={14} strokeWidth={3} />
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            <div className="p-6 border-t border-slate-100 bg-white flex justify-end shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-10">
              <Button
                onClick={() => setIsMemberModalOpen(false)}
                className="bg-slate-900 hover:bg-slate-800 px-10 h-12 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl shadow-xl shadow-slate-200"
              >
                Done
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </motion.div>
  );
};

const SectionCard = ({ title, subtitle, action, icon, children }: any) => (
  <motion.div variants={itemVariants}>
    <Card className="p-6 md:p-10 border-none shadow-xl shadow-slate-200/50 rounded-[2rem] bg-white overflow-visible">
      <div className="flex items-start justify-between mb-8 md:mb-10 pb-6 border-b border-slate-50">
        <div className="flex items-start gap-4 text-start">
          {icon && (
             <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-900 mt-1 shadow-inner border border-slate-100">
                {icon}
             </div>
          )}
          <div>
            <h2 className="text-lg md:text-xl font-black text-slate-900 uppercase tracking-tight">{title}</h2>
            {subtitle && <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-wide opacity-70">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </Card>
  </motion.div>
);

export default CreateWorkspacePage;
