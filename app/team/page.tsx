
import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sidebar } from '../../components/shared/Sidebar';
import {
  Search,
  SearchX,
  Plus,
  Calendar,
  Mail,
  Phone,
  Pencil,
  Trash2,
  AlertCircle,
  ShieldCheck,
  LayoutGrid,
  Check,
  RefreshCw,
  Lock,
  X,
  ExternalLink,
  Shield,
  User,
  Users,
  Clock,
  Briefcase,
  ChevronRight,
  UserPlus,
  // Added missing UserMinus import
  UserMinus,
  ArrowRight,
  UserCheck,
  MessageSquare,
  ChevronDown,
  AlertTriangle
} from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { TextArea } from '../../components/ui/TextArea';
import { useTeam } from '../../contexts/TeamContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useAuth } from '../../contexts/AuthContext';
import { useEvents } from '../../contexts/EventsContext';
import { usePermissions } from '../../contexts/PermissionsContext';
import { useNavigate } from 'react-router-dom';
import { TeamMember, PendingMember } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { SkeletonMemberRow } from '../../components/ui/Skeleton';
import { EMAIL_REGEX } from '../../utils/validators';
import { useToast } from '../../contexts/ToastContext';

const TeamPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, isRTL } = useTranslation();
  const {
    members,
    pendingMembers,
    roles,
    isLoading,
    mutatingIds,
    updateMember,
    deleteMember,
    inviteMember,
    updatePendingMember,
    deletePendingMember,
    resendInvitation,
    fetchMembers,
    fetchInvitations
  } = useTeam();
  const { success, error: toastError } = useToast();

  const { activeWorkspace, workspaces } = useWorkspace();
  const { events } = useEvents();
  const { can } = usePermissions();

  const [activeTab, setActiveTab] = useState<'Registered' | 'Pending'>('Registered');
  const [searchQuery, setSearchQuery] = useState('');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'EXISTING' | 'INVITE'>('EXISTING');
  const [globalSearch, setGlobalSearch] = useState('');
  const [inviteForm, setInviteForm] = useState({ firstName: '', lastName: '', email: '', roleId: '', message: '' });
  const [selectedStudioRoles, setSelectedStudioRoles] = useState<Record<string, string>>({});
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedDetailMember, setSelectedDetailMember] = useState<TeamMember | PendingMember | null>(null);
  const [isEditingRole, setIsEditingRole] = useState(false);
  const [roleEditValue, setRoleEditValue] = useState(''); // This will store role_id
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ id: string, name: string, type: 'Registered' | 'Pending' } | null>(null);
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);

  const studioLevelRoles = useMemo(() => {
    return roles.filter(r => r.level === 'studio' && !r.isSystem);
  }, [roles]);

  const canAddMembers = can('member_add');

  const studioMembers = useMemo(() => {
    if (!activeWorkspace) return [];
    const wsEventIds = events.map(e => e.id);
    return members.filter(m => {
      if (m.isOwner || m.role === 'Owner' || m.role === 'SuperAdmin / Owner') return true;
      if (m.allowedWorkspaceIds?.includes(activeWorkspace.id)) return true;
      return m.allowedEventIds?.some(id => wsEventIds.includes(id));
    });
  }, [members, activeWorkspace, events]);

  const studioPending = useMemo(() => {
    if (!activeWorkspace) return [];
    return pendingMembers.filter(p => p.allowedWorkspaceIds?.includes(activeWorkspace.id));
  }, [pendingMembers, activeWorkspace]);

  const filteredMembers = studioMembers.filter(m => m.firstName.toLowerCase().includes(searchQuery.toLowerCase()) || m.lastName.toLowerCase().includes(searchQuery.toLowerCase()) || m.email.toLowerCase().includes(searchQuery.toLowerCase()));
  const filteredPending = studioPending.filter(m => m.email.toLowerCase().includes(searchQuery.toLowerCase()) || (m.firstName || '').toLowerCase().includes(searchQuery.toLowerCase()));
  const listToRender = activeTab === 'Registered' ? filteredMembers : filteredPending;

  const otherGlobalMembers = useMemo(() => {
    const studioEmails = new Set(studioMembers.map(m => m.email));
    return members.filter(m => !studioEmails.has(m.email) && !m.isOwner && m.role !== 'Owner' && m.role !== 'SuperAdmin / Owner');
  }, [members, studioMembers]);

  const filteredGlobalMembers = otherGlobalMembers.filter(m => `${m.firstName} ${m.lastName}`.toLowerCase().includes(globalSearch.toLowerCase()) || m.email.toLowerCase().includes(globalSearch.toLowerCase()));

  const handleOpenAddModal = () => { if (!canAddMembers) { alert("Access denied."); return; } setAddMode('EXISTING'); setGlobalSearch(''); setIsAddModalOpen(true); };

  const handleAddExistingToStudio = async (member: TeamMember) => {
    if (!activeWorkspace) return;
    const roleId = selectedStudioRoles[member.id] || null;
    try {
      // Update member with role_id and workspaceIds (API mapper expects workspaceIds)
      await updateMember(member.id, {
        roleId: roleId,
        workspaceIds: Array.from(new Set([...(member.allowedWorkspaceIds || []), activeWorkspace.id]))
      });
      // Refetch to update UI immediately
      await fetchMembers();
      setIsAddModalOpen(false);
    } catch (error) {
      console.error('Error adding member to workspace:', error);
    }
  };

  const handleSendInvite = async () => {
    if (!inviteForm.firstName || !inviteForm.email || !inviteForm.roleId || !activeWorkspace?.id) return;
    try {
      await inviteMember({
        email: inviteForm.email.trim().toLowerCase(),
        firstName: inviteForm.firstName,
        lastName: inviteForm.lastName,
        roleId: inviteForm.roleId || null,
        accessLevel: 'Full Access',
        workspaceIds: [activeWorkspace.id],
        message: inviteForm.message
      });
      // Refetch to update UI immediately
      await fetchInvitations();
      setIsAddModalOpen(false);
      setInviteForm({ firstName: '', lastName: '', email: '', roleId: '', message: '' });
      setActiveTab('Pending');
    } catch (error) {
      console.error('Error sending invitation:', error);
    }
  };

  const handleOpenDetail = (member: TeamMember | PendingMember) => {
    setSelectedDetailMember(member);
    setIsEditingRole(false);
    // Store the role_id for editing
    setRoleEditValue((member as any).roleId || '');
    setIsDetailModalOpen(true);
  };

  const handleUpdateRole = async () => {
    if (!selectedDetailMember) return;

    setIsUpdatingRole(true);
    try {
      if (activeTab === 'Registered') {
        // Send role_id to API
        await updateMember(selectedDetailMember.id, { roleId: roleEditValue });
        // Refetch to update UI immediately
        await fetchMembers();
      } else {
        updatePendingMember(selectedDetailMember.id, { role: roleEditValue });
        await fetchInvitations();
      }
      // Close modal after successful update
      setIsDetailModalOpen(false);
      setIsEditingRole(false);
    } catch (error: any) {
      console.error('Error updating role:', error);
      toastError(error.message || 'Failed to update role.');
    } finally {
      setIsUpdatingRole(false);
    }
  };

  const handleDelete = (member: TeamMember | PendingMember, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const m = member as any;
    // Don't allow removing owners
    if (m.role === 'Owner' || m.role === 'SuperAdmin / Owner' || m.isOwner) return;

    setItemToDelete({
      id: member.id,
      name: isRegistered(member) ? `${member.firstName} ${member.lastName}` : (member.firstName || member.email),
      type: activeTab
    });
    setIsDeleteModalOpen(true);
    setIsDetailModalOpen(false);
  };

  const isRegistered = (m: TeamMember | PendingMember): m is TeamMember => {
    return (m as TeamMember).firstName !== undefined;
  };

  const confirmDelete = async () => {
    if (!itemToDelete || !activeWorkspace) return;

    const wsId = activeWorkspace.id;
    const handleRemoval = async (m: any, isPending: boolean) => {
      // Logic: Remove ONLY this studio ID from the user's allowed list
      let currentWS = [...(m.allowedWorkspaceIds || [])].filter(id => id !== wsId);

      // Also remove event-level access for events inside this studio
      const wsEventIds = events.map(e => e.id);
      const nextEvents = (m.allowedEventIds || []).filter(id => !wsEventIds.includes(id));

      try {
        if (isPending) {
          updatePendingMember(m.id, { allowedWorkspaceIds: currentWS, allowedEventIds: nextEvents });
          await fetchInvitations();
        } else {
          // Use workspaceIds for API mapper 
          await updateMember(m.id, { workspaceIds: currentWS });
          await fetchMembers();
        }
        // success toast will be handled by context
      } catch (error) {
        console.error('Error updating member access:', error);
        throw error;
      }
    };

    try {
      if (itemToDelete.type === 'Registered') {
        const m = members.find(m => m.id === itemToDelete.id);
        if (m) {
          await handleRemoval(m, false);
        }
      } else {
        const p = pendingMembers.find(p => p.id === itemToDelete.id);
        if (p) {
          await handleRemoval(p, true);
        }
      }
    } catch (err) {
      // Error already handled in handleRemoval
    } finally {
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    }
  };

  // Transform events for display
  const transformedEvents = useMemo(() => {
    return events.map(e => ({
      id: e.id,
      title: e.title,
      coverUrl: e.cover_url || ''
    }));
  }, [events]);

  const assignedEvents = selectedDetailMember ? (
    selectedDetailMember.accessLevel === 'Full Access'
      ? transformedEvents
      : transformedEvents.filter(e => selectedDetailMember.allowedEventIds?.includes(e.id))
  ) : [];

  return (
    <div className="flex h-screen bg-slate-50 font-sans overflow-hidden text-start relative">
      {/* Ambient Background with Horizontal & Vertical Grid Lines */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
        
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-400/20 rounded-full blur-[120px] mix-blend-multiply animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-400/20 rounded-full blur-[120px] mix-blend-multiply animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      <Sidebar />
      <div className="flex-1 flex flex-col h-full overflow-hidden pb-16 md:pb-0 z-10 relative">
        <header className="bg-white/60 backdrop-blur-xl px-4 md:px-8 py-8 border-b border-slate-200/60 flex-shrink-0 sticky top-0 z-20">
          
          <div className={cn("flex flex-col md:flex-row md:items-center justify-between gap-6", isRTL && "md:flex-row-reverse")}>
            <div className={cn("text-start", isRTL && "text-right")}>
              <motion.h1 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-2xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-slate-900 to-slate-700 uppercase tracking-tight leading-none mb-2"
              >
                {t('team_title')}
              </motion.h1>
              <motion.p 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="text-[11px] font-black text-slate-500 uppercase tracking-[0.2em]"
              >
                {activeWorkspace?.name.toUpperCase()} PERSONNEL DIRECTORY
              </motion.p>
            </div>
            
            <div className={cn("flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto", isRTL && "sm:flex-row-reverse")}>
              <div className="relative w-full sm:w-72">
                <Search className={cn("absolute top-1/2 -translate-y-1/2 text-slate-400", isRTL ? "right-4" : "left-4")} size={18} />
                <input 
                  type="text" 
                  placeholder={t('search_staff_placeholder')} 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className={cn("w-full py-3.5 bg-white/80 border border-slate-200/60 rounded-2xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all shadow-sm text-start", isRTL ? "pr-12 pl-4" : "pl-12 pr-4")} 
                />
              </div>

              {canAddMembers && (
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto">
                  <Button onClick={handleOpenAddModal} className="bg-slate-900 text-white font-black uppercase tracking-widest text-[11px] h-12 md:h-14 px-8 shadow-xl shadow-slate-900/10 hover:bg-slate-800 w-full rounded-2xl transition-all">
                    <Plus size={18} className={isRTL ? "ml-2" : "mr-2"} strokeWidth={3} /> {t('add_member')}
                  </Button>
                </motion.div>
              )}
            </div>
          </div>

          <div className="mt-8 flex justify-center sm:justify-start">
            <div className={cn("bg-slate-200/50 p-1.5 rounded-2xl inline-flex overflow-hidden relative backdrop-blur-md", isRTL && "flex-row-reverse")}>
              {(['Registered', 'Pending'] as const).map(tab => (
                <button 
                  key={tab} 
                  onClick={() => setActiveTab(tab)} 
                  className={cn("relative z-10 px-8 md:px-12 py-3 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl transition-colors", activeTab === tab ? "text-slate-900" : "text-slate-500 hover:text-slate-700")}
                >
                  {activeTab === tab && (
                    <motion.div
                      layoutId="activeTabTeam"
                      className="absolute inset-0 bg-white rounded-xl shadow-sm"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    />
                  )}
                  <span className="relative z-20 flex items-center justify-center gap-2">
                    {tab === 'Registered' ? <Users size={14} /> : <UserPlus size={14} />}
                    {tab === 'Registered' ? t('tab_registered') : t('tab_pending')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-x-auto overflow-y-auto p-4 md:p-8 custom-scrollbar">
          <div className="bg-white/60 backdrop-blur-xl border border-slate-200/60 rounded-[2rem] overflow-hidden shadow-sm min-w-[900px] md:min-w-0 relative">
            <div className="overflow-x-auto">
              <table className={cn("w-full text-left border-collapse", isRTL && "text-right")}>
                <thead>
                  <tr className={cn("border-b border-slate-200/60 bg-slate-50/50", isRTL && "flex-row-reverse")}>
                    <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('name_header')}</th>
                    <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('role_header')}</th>
                    <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('stats_header')}</th>
                    <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('contact_header')}</th>
                    <th className={cn("px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]", isRTL ? "text-left" : "text-right")}>{t('actions_header')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100/50 bg-white/40">
                  <AnimatePresence mode="popLayout">
                    {isLoading && listToRender.length === 0 ? (
                      <motion.tr initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <td colSpan={5}><SkeletonMemberRow /><SkeletonMemberRow /><SkeletonMemberRow /></td>
                      </motion.tr>
                    ) : listToRender.length === 0 ? (
                      <motion.tr initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <td colSpan={5} className="py-32 text-center text-slate-400">
                          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center justify-center opacity-70">
                            <SearchX size={56} className="mb-6 text-slate-300" strokeWidth={1.5} />
                            <p className="text-[12px] font-black uppercase tracking-[0.2em]">{t('no_staff_found')}</p>
                          </motion.div>
                        </td>
                      </motion.tr>
                    ) : (
                      listToRender.map((member, index) => {
                        const isRegisteredState = activeTab === 'Registered';
                        const m = member as any;
                        const isOwner = m.role === 'Owner' || m.role === 'SuperAdmin / Owner' || m.isOwner;
                        const isMutating = mutatingIds.has(member.id);
                        
                        return (
                          <motion.tr
                            layout
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ duration: 0.2, delay: index * 0.05 }}
                            key={member.id}
                            className={cn(
                              "hover:bg-blue-50/30 transition-colors group cursor-pointer",
                              isMutating && "opacity-50 pointer-events-none"
                            )}
                            onClick={() => handleOpenDetail(member)}
                          >
                            <td className="px-8 py-5">
                              <div className={cn("flex items-center gap-5", isRTL && "flex-row-reverse")}>
                                <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-sm font-black shadow-sm flex-shrink-0 ring-4 ring-white/50 group-hover:ring-blue-100 transition-all duration-300", (member as any).avatarColor || 'bg-slate-100 text-slate-500')}>
                                  {(member as any).initials || (((member as any).firstName?.[0] || '') + ((member as any).lastName?.[0] || '') || member.email.substring(0, 2)).toUpperCase()}
                                </div>
                                <div className={cn("min-w-0 text-start", isRTL && "text-right")}>
                                  <h3 className="text-base font-black text-slate-900 truncate tracking-tight group-hover:text-blue-600 transition-colors">
                                    {isRegisteredState ? `${m.firstName} ${m.lastName}` : (m.firstName ? `${m.firstName} ${m.lastName || ''}` : t('invitation_pending_label'))}
                                  </h3>
                                  {!isRegisteredState && <p className="text-[10px] text-amber-600 font-black uppercase tracking-widest mt-1">{m.status}</p>}
                                </div>
                              </div>
                            </td>
                            <td className="px-8 py-5">
                              <span className={cn("inline-flex px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-[0.15em] border backdrop-blur-sm", isOwner ? "bg-slate-900 text-white border-transparent shadow-md" : "bg-white/80 text-slate-600 border-slate-200")}>
                                {m.role || 'Studio Member'}
                              </span>
                            </td>
                            <td className="px-8 py-5">
                              <div className={cn("flex items-center gap-3 text-slate-600 font-mono", isRTL && "flex-row-reverse")}>
                                <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                                  <Calendar size={14} className="text-slate-400" />
                                </div>
                                <span className="text-xs font-bold">{isRegisteredState ? (m.eventsCount || 0) : (m.allowedEventIds?.length || 0)} {t('events_count_label')}</span>
                              </div>
                            </td>
                            <td className="px-8 py-5">
                              <div className="space-y-1">
                                <div className={cn("flex items-center gap-3 text-[12px] text-slate-500 font-bold", isRTL && "flex-row-reverse")}>
                                  <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                                    <Mail size={14} className="text-slate-400" />
                                  </div>
                                  <span className="truncate max-w-[200px] tracking-tight">{member.email}</span>
                                </div>
                              </div>
                            </td>
                            <td className={cn("px-8 py-5", isRTL ? "text-left" : "text-right")}>
                              {isOwner ? (
                                <div className={cn("inline-flex items-center gap-2 px-4 py-2 bg-slate-100/50 text-slate-400 rounded-xl cursor-default border border-slate-200/50", isRTL && "flex-row-reverse")}>
                                  <Lock size={14} strokeWidth={2.5} /><span className="text-[10px] font-black uppercase tracking-[0.2em]">{t('fixed_label')}</span>
                                </div>
                              ) : (
                                <div className={cn("flex items-center gap-2 md:opacity-0 md:group-hover:opacity-100 transition-all duration-300", isRTL ? "justify-start" : "justify-end")}>
                                  {!isRegisteredState && can('member_add') && (
                                    <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={async (e) => { e.stopPropagation(); try { await resendInvitation(member.id); success('Invitation resent successfully!'); await fetchInvitations(); } catch (err) { toastError('Failed to resend invitation. Please try again.'); } }} className="p-3 bg-white text-slate-400 hover:text-indigo-600 border border-slate-200 hover:border-indigo-200 hover:bg-indigo-50 rounded-xl transition-all shadow-sm" title={t('resend_label')}>
                                      <RefreshCw size={16} />
                                    </motion.button>
                                  )}
                                  {can('member_remove') && (
                                    <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={(e) => handleDelete(member, e)} className="p-3 bg-white text-slate-400 hover:text-red-600 border border-slate-200 hover:border-red-200 hover:bg-red-50 rounded-xl transition-all shadow-sm" title="Remove from Studio">
                                      <Trash2 size={16} />
                                    </motion.button>
                                  )}
                                </div>
                              )}
                            </td>
                          </motion.tr>
                        );
                      })
                    )}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* --- ADD MEMBER MODAL --- */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="ADD MEMBER TO STUDIO" className="max-w-[800px] w-full" contentClassName="p-0 overflow-hidden bg-slate-50/50">
        <div className="bg-transparent">
          <div className="flex bg-slate-200/50 p-1.5 mx-6 sm:mx-10 mt-8 rounded-2xl backdrop-blur-md">
            <button onClick={() => setAddMode('EXISTING')} className={cn("flex-1 py-3.5 text-[11px] font-black uppercase tracking-widest rounded-xl transition-all relative", addMode === 'EXISTING' ? "text-slate-900" : "text-slate-500 hover:text-slate-700")}>
              {addMode === 'EXISTING' && <motion.div layoutId="addModeTab" className="absolute inset-0 bg-white rounded-xl shadow-md border border-slate-100" />}
              <span className="relative z-10">Organization Pool</span>
            </button>
            <button onClick={() => setAddMode('INVITE')} className={cn("flex-1 py-3.5 text-[11px] font-black uppercase tracking-widest rounded-xl transition-all relative", addMode === 'INVITE' ? "text-slate-900" : "text-slate-500 hover:text-slate-700")}>
              {addMode === 'INVITE' && <motion.div layoutId="addModeTab" className="absolute inset-0 bg-white rounded-xl shadow-md border border-slate-100" />}
              <span className="relative z-10">External Invite</span>
            </button>
          </div>
          
          <div className="p-6 sm:p-10 min-h-[450px]">
            <AnimatePresence mode="wait">
              {addMode === 'EXISTING' ? (
                <motion.div key="existing" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
                  <div className="relative">
                    <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                    <input type="text" placeholder="Search global team members..." value={globalSearch} onChange={e => setGlobalSearch(e.target.value)} className="w-full pl-14 pr-6 py-4 bg-white border border-slate-200/60 shadow-sm rounded-2xl text-sm font-bold focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500/50 outline-none text-start transition-all" />
                  </div>
                  <div className="max-h-[350px] overflow-y-auto divide-y divide-slate-100/60 bg-white border border-slate-200/60 rounded-3xl shadow-sm custom-scrollbar">
                    {filteredGlobalMembers.length === 0 ? (
                      <div className="py-24 text-center text-slate-400">
                        <Users className="mx-auto mb-6 opacity-20" size={64} />
                        <p className="text-[12px] font-black uppercase tracking-widest">Pool exhausted</p>
                      </div>
                    ) : (
                      filteredGlobalMembers.map(m => (
                        <div key={m.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-6 hover:bg-slate-50/50 transition-colors">
                          <div className="flex items-center gap-5 text-start">
                            <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-sm font-black shadow-sm ring-4 ring-white", m.avatarColor)}>{m.initials}</div>
                            <div className="min-w-0">
                              <h4 className="text-base font-black text-slate-900 truncate tracking-tight">{m.firstName} {m.lastName}</h4>
                              <p className="text-[11px] text-slate-500 font-bold font-mono truncate tracking-tight my-0.5">{m.email}</p>
                              <span className="text-[9px] font-black uppercase text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg mt-1 inline-block tracking-[0.1em] border border-indigo-100/50">GLOBAL: {m.role}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="w-48">
                              <Select value={selectedStudioRoles[m.id] || ''} onChange={e => setSelectedStudioRoles(prev => ({ ...prev, [m.id]: e.target.value }))} options={studioLevelRoles.map(r => ({ label: r.name.toUpperCase(), value: r.id }))} className="h-12 bg-slate-50 text-[11px] font-bold border-slate-200" />
                            </div>
                            <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => handleAddExistingToStudio(m)} className="h-12 px-6 bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-black uppercase tracking-widest rounded-xl shadow-lg transition-all">
                              Add
                            </motion.button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              ) : (
                <motion.div key="invite" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                  <div className="bg-white p-8 rounded-3xl border border-slate-200/60 shadow-sm space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <Input label="First Name" placeholder="John" value={inviteForm.firstName} onChange={e => setInviteForm({ ...inviteForm, firstName: e.target.value })} className="bg-slate-50" />
                      <Input label="Last Name" placeholder="Doe" value={inviteForm.lastName} onChange={e => setInviteForm({ ...inviteForm, lastName: e.target.value })} className="bg-slate-50" />
                    </div>
                    <Input label="Email Address" placeholder="john@example.com" value={inviteForm.email} onChange={e => setInviteForm({ ...inviteForm, email: e.target.value })} className="bg-slate-50" />
                    <Select label="Studio Role" value={inviteForm.roleId} onChange={e => setInviteForm({ ...inviteForm, roleId: e.target.value })} options={[{ label: "SELECT A ROLE FROM LIST", value: "" }, ...studioLevelRoles.map(r => ({ label: r.name.toUpperCase(), value: r.id }))]} className="bg-slate-50 h-12" />
                    <TextArea label="Personal Message (Optional)" placeholder="Welcome to the team!" value={inviteForm.message} onChange={e => setInviteForm({ ...inviteForm, message: e.target.value })} className="bg-slate-50 min-h-[100px]" />
                  </div>
                  <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                    <Button onClick={handleSendInvite} disabled={!inviteForm.firstName || !inviteForm.email || !EMAIL_REGEX.test(inviteForm.email.trim()) || !inviteForm.roleId} className="w-full bg-slate-900 h-14 text-xs font-black uppercase tracking-[0.2em] rounded-2xl shadow-xl hover:bg-slate-800 disabled:opacity-50">
                      Send Studio Invitation
                    </Button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </Modal>

      {/* --- MEMBER DETAIL MODAL --- */}
      <Modal isOpen={isDetailModalOpen} onClose={() => setIsDetailModalOpen(false)} title={t('member_details_title')} className="max-w-3xl w-full" contentClassName="p-6 sm:p-10 bg-slate-50/50">
        {selectedDetailMember && (
          <div className="space-y-8">
            <div className="flex items-center gap-8 p-8 bg-white rounded-[2rem] border border-slate-200/60 shadow-sm relative overflow-hidden">
              {/* Background accent */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-blue-100/50 to-transparent rounded-bl-full pointer-events-none" />
              
              <div className={cn("w-24 h-24 rounded-[2rem] flex items-center justify-center text-3xl font-black shadow-xl ring-[10px] ring-slate-50 z-10", (selectedDetailMember as any).avatarColor || 'bg-slate-100 text-slate-500')}>
                {(selectedDetailMember as any).initials || (selectedDetailMember.firstName?.[0] || selectedDetailMember.email[0]).toUpperCase()}
              </div>
              <div className="text-start flex-1 min-w-0 flex flex-col justify-center z-10">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight mb-2">
                  {selectedDetailMember.firstName ? `${selectedDetailMember.firstName} ${selectedDetailMember.lastName || ''}` : t('invitation_pending_label')}
                </h2>
                {isEditingRole ? (
                  <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
                    <Select value={roleEditValue} onChange={e => setRoleEditValue(e.target.value)} options={studioLevelRoles.map(r => ({ label: r.name.toUpperCase(), value: r.id }))} className="h-12 py-0 text-[11px] font-black uppercase tracking-widest border-blue-500 shadow-sm bg-white focus:ring-4 focus:ring-blue-500/20" />
                  </motion.div>
                ) : (
                  <span className="inline-block px-3 py-1 bg-slate-100 rounded-lg text-[10px] font-black text-slate-600 uppercase tracking-[0.2em] border border-slate-200">
                    {selectedDetailMember.role || 'Studio Member'}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <DetailItem label={t('email_address_label')} value={selectedDetailMember.email} icon={<Mail size={16} />} />
              <DetailItem label={t('joined_studio_label')} value={activeTab === 'Registered' ? ((selectedDetailMember as TeamMember).joinedDate || 'Jan 10, 2025') : ((selectedDetailMember as any).sentDate || 'Pending')} icon={<Clock size={16} />} />
            </div>

            <div className="text-start space-y-5 bg-white p-8 rounded-[2rem] border border-slate-200/60 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-100 rounded-xl text-slate-500">
                  <Briefcase size={16} />
                </div>
                <h3 className="text-[11px] font-black text-slate-900 uppercase tracking-[0.2em]">{t('linked_events_label')}</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {assignedEvents.length === 0 ? (
                  <div className="col-span-full py-12 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">No active events assigned</p>
                  </div>
                ) : (
                  assignedEvents.map(ev => (
                    <motion.div whileHover={{ scale: 1.02 }} key={ev.id} className="flex items-center gap-4 p-3 bg-white border border-slate-200 rounded-2xl shadow-sm hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group">
                      <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0">
                        <img src={ev.coverUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt="" />
                      </div>
                      <span className="text-sm font-bold text-slate-700 truncate group-hover:text-blue-600 transition-colors">{ev.title}</span>
                    </motion.div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row gap-4">
              {((selectedDetailMember as any).role === 'Owner' || (selectedDetailMember as any).role === 'SuperAdmin / Owner' || roles.find(r => r.name === selectedDetailMember.role)?.isSystem) ? (
                <div className="w-full py-5 text-center text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] bg-slate-100 rounded-2xl border border-slate-200">
                  {t('protected_profile_label')}
                </div>
              ) : (
                isEditingRole ? (
                  <>
                    <Button variant="outline" className="flex-1 h-14 rounded-2xl text-[11px] font-black uppercase tracking-widest border-slate-300 hover:bg-slate-100" onClick={() => setIsEditingRole(false)} disabled={isUpdatingRole}>Cancel</Button>
                    <Button className="flex-1 h-14 rounded-2xl text-[11px] font-black bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20" onClick={handleUpdateRole} isLoading={isUpdatingRole} disabled={isUpdatingRole}>Save Role</Button>
                  </>
                ) : (
                  <>
                    {can('member_manage') && <Button variant="outline" className="flex-1 h-14 rounded-2xl text-[11px] font-black uppercase tracking-widest border-slate-300 bg-white hover:bg-slate-50" onClick={() => setIsEditingRole(true)}>{t('edit_access_btn')}</Button>}
                    {can('member_remove') && <Button className="flex-1 h-14 rounded-2xl text-[11px] font-black bg-white border border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300 shadow-sm" onClick={(e) => handleDelete(selectedDetailMember, e)}>{t('remove_member_btn')}</Button>}
                  </>
                )
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* --- STUDIO REMOVAL CONFIRMATION MODAL --- */}
      <Modal isOpen={isDeleteModalOpen} onClose={() => setIsDeleteModalOpen(false)} title="Remove from Studio" className="max-w-[400px]">
        <div className="flex flex-col items-center text-center space-y-6 pt-4">
          <div className="w-20 h-20 bg-red-50 rounded-[2rem] flex items-center justify-center mb-2 shadow-inner border border-red-100 relative">
            <div className="absolute inset-0 bg-red-400/20 rounded-[2rem] blur-xl animate-pulse" />
            <UserMinus className="text-red-600 w-10 h-10 relative z-10" />
          </div>
          <div className="space-y-4">
            <h4 className="text-xl font-black text-slate-900 tracking-tight">Remove from Studio?</h4>
            <div className="text-sm text-slate-500 max-w-xs mx-auto leading-relaxed font-medium">
              Are you sure you want to remove <span className="font-bold text-slate-900">{itemToDelete?.name}</span> from <strong>{activeWorkspace?.name}</strong>?
              <div className="mt-4 p-3 bg-amber-50 border border-amber-200/60 rounded-xl text-amber-700 text-[11px] flex gap-2 text-start font-bold">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
                <p>The member will lose access to this studio but remain in your global organization pool.</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 w-full pt-6">
            <Button variant="outline" onClick={() => setIsDeleteModalOpen(false)} className="w-full h-12 rounded-xl text-[11px] font-black uppercase tracking-widest border-slate-200 hover:bg-slate-50">
              {t('cancel')}
            </Button>
            <Button onClick={confirmDelete} className="w-full h-12 rounded-xl text-[11px] font-black uppercase tracking-widest bg-red-600 text-white hover:bg-red-700 transition-colors shadow-lg shadow-red-500/20">
              Remove
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

const DetailItem = ({ label, value, icon }: { label: string, value: string, icon: React.ReactNode }) => (
  <div className="p-6 bg-white border border-slate-200/60 rounded-2xl shadow-sm text-start flex items-start gap-4">
    <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-slate-400 mt-0.5 shadow-sm">
      {icon}
    </div>
    <div className="min-w-0">
      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">{label}</p>
      <p className="text-sm font-bold text-slate-900 truncate tracking-tight">{value}</p>
    </div>
  </div>
);

export default TeamPage;
