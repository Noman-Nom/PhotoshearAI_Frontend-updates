import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Search,
  Grid,
  List,
  AlertTriangle,
  ChevronDown,
  LayoutGrid,
  Check,
  X,
  Loader2,
  Calendar,
  Image as ImageIcon,
  Video,
  HardDrive
} from 'lucide-react';
import { Sidebar } from '../../components/shared/Sidebar';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { EventCard, EventData } from './components/EventCard';
import { EventListItem } from './components/EventListItem';
import { cn } from '../../utils/cn';
import { formatBytes } from '../../utils/formatters';
import { useTeam } from '../../contexts/TeamContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useEvents } from '../../contexts/EventsContext';
import { usePermissions } from '../../contexts/PermissionsContext';
import { TeamMember } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { SkeletonEventCard } from '../../components/ui/Skeleton';
import { collaboratorsApi } from '../../services/eventsApi';
import { useToast } from '../../contexts/ToastContext';

// Animation Variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05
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

const MyEventsPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, isRTL } = useTranslation();
  const { members, updateMember } = useTeam();
  const { activeWorkspace } = useWorkspace();
  const { events: apiEvents, isLoading, deleteEvent, refreshEvents } = useEvents();
  const { can } = usePermissions();
  const { success: toastSuccess, error: toastError } = useToast();

  const [filter, setFilter] = useState<'All' | 'Published' | 'Draft'>('All');
  const [viewMode, setViewMode] = useState<'Grid' | 'List'>('Grid');
  const [searchQuery, setSearchQuery] = useState('');

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [eventToDelete, setEventToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isCollaboratorModalOpen, setIsCollaboratorModalOpen] = useState(false);
  const [targetCollaboratorEvent, setTargetCollaboratorEvent] = useState<EventData | null>(null);
  const [collaboratorSearch, setCollaboratorSearch] = useState('');

  // Transform API events to EventData format
  const events: EventData[] = useMemo(() => {
    return apiEvents.map(ev => ({
      id: ev.id,
      title: ev.title,
      date: ev.event_date,
      status: ev.status === 'published' ? 'Published' : 'Draft',
      imageUrl: ev.cover_url || '',
      stats: {
        photos: Math.max(ev.total_photos || 0, ev.collections?.reduce((sum, c) => sum + (c.photo_count || 0), 0) || 0),
        videos: Math.max(ev.total_videos || 0, ev.collections?.reduce((sum, c) => sum + (c.video_count || 0), 0) || 0),
        size: formatBytes(ev.total_size_bytes || 0)
      },
      collaborators: ev.collaborators?.map(c =>
        c.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(c.first_name + ' ' + c.last_name)}&background=random&color=fff`
      ) || []
    }));
  }, [apiEvents]);

  const filteredEvents = events.filter(event => {
    const matchesFilter = filter === 'All' ? true : event.status === filter;
    const matchesSearch = event.title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const handleDeleteClick = (id: string) => {
    setEventToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (eventToDelete) {
      setIsDeleting(true);
      try {
        await deleteEvent(eventToDelete);
        setIsDeleteModalOpen(false);
        setEventToDelete(null);
      } catch (err) {
        console.error('Failed to delete event:', err);
      } finally {
        setIsDeleting(false);
      }
    }
  };

  const handleOpenCollaboratorModal = (id: string) => {
    const event = events.find(e => e.id === id);
    if (event) {
      setTargetCollaboratorEvent(event);
      setCollaboratorSearch('');
      setIsCollaboratorModalOpen(true);
    }
  };

  // NOTE: Collaborator add/remove will need to be updated to use collaboratorsApi
  // For now, these are placeholder implementations that log the action
  const handleAddCollaborator = async (member: TeamMember) => {
    if (!targetCollaboratorEvent) return;
    try {
      await collaboratorsApi.add(targetCollaboratorEvent.id, member.id);
      toastSuccess(`${member.firstName} added to event`);
      await refreshEvents();
    } catch (err: any) {
      toastError(err.message || 'Failed to add team member');
    }
  };

  const handleRemoveCollaborator = async (member: TeamMember) => {
    if (!targetCollaboratorEvent) return;
    try {
      await collaboratorsApi.remove(targetCollaboratorEvent.id, member.id);
      toastSuccess(`${member.firstName} removed from event`);
      await refreshEvents();
    } catch (err: any) {
      toastError(err.message || 'Failed to remove team member');
    }
  };

  const handleUploadClick = (id: string) => {
    const event = apiEvents.find(e => e.id === id);
    if (event) {
      navigate(`/events/${event.slug}`);
    }
  };

  const filteredTeamMembers = members.filter(m =>
    m.firstName.toLowerCase().includes(collaboratorSearch.toLowerCase()) ||
    m.email.toLowerCase().includes(collaboratorSearch.toLowerCase())
  );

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
        <header className="px-6 md:px-8 pt-6 md:pt-8 pb-4 md:pb-6 bg-white/70 backdrop-blur-md border-b border-white/20 sticky top-0 z-20">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-6">
            <div className="text-start">
              <h1 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">{t('my_events_title')}</h1>
              <p className="text-xs md:text-sm text-slate-500 mt-1 font-medium">{t('my_events_subtitle')}</p>
            </div>
            {can('event_add') && (
              <Button onClick={() => navigate('/create-event')} className="bg-slate-900 text-white font-bold h-11 px-6 shadow-lg shadow-slate-200 hover:bg-slate-800 hover:shadow-xl transition-all duration-300 rounded-xl text-sm w-full sm:w-auto">
                <Plus className={isRTL ? "ml-2" : "mr-2"} size={18} strokeWidth={3} /> {t('add_new_event')}
              </Button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 md:gap-4">
            <div className="relative flex-1 min-w-0 sm:min-w-[200px] md:min-w-[300px] max-w-sm group">
              <Search className={cn("absolute top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors z-10", isRTL ? "right-3" : "left-3")} size={18} />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={t('search_events_placeholder')}
                className={cn("w-full py-2.5 bg-white/70 backdrop-blur-xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl text-sm focus:ring-2 focus:ring-blue-100/50 focus:border-blue-400/50 transition-all text-start placeholder:text-slate-400 font-medium relative z-0", isRTL ? "pr-10 pl-4" : "pl-10 pr-4")}
              />
            </div>

            <div className="flex items-center bg-white/70 backdrop-blur-xl p-1.5 rounded-xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-x-auto">
              {(['All', 'Published', 'Draft'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    "px-4 py-1.5 text-[10px] md:text-[11px] font-bold uppercase tracking-widest rounded-lg transition-all whitespace-nowrap",
                    filter === f ? "bg-white text-slate-900 shadow-sm border border-slate-100" : "text-slate-500 hover:text-slate-700 hover:bg-white/50"
                  )}
                >
                  {t(f.toLowerCase())}
                </button>
              ))}
            </div>

            <div className="flex-1 hidden sm:block" />

            <div className="flex items-center gap-2">
              <button className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 border border-white/60 rounded-xl text-[10px] md:text-xs font-bold text-slate-600 bg-white/70 backdrop-blur-xl hover:bg-white hover:border-blue-100/50 hover:shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:-translate-y-0.5 uppercase tracking-wider transition-all">
                <LayoutGrid size={14} className="text-slate-400" />
                <span className="hidden sm:inline">{t('sort_newest')}</span>
                <ChevronDown size={14} className="text-slate-400" />
              </button>

              <div className="flex items-center border border-white/60 rounded-xl overflow-hidden bg-white/70 backdrop-blur-xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-1 gap-1">
                <button
                  onClick={() => setViewMode('Grid')}
                  className={cn("p-2 transition-all rounded-lg", viewMode === 'Grid' ? "bg-white text-blue-600 shadow-sm" : "text-slate-400 hover:bg-white/50 hover:text-slate-600")}
                >
                  <Grid size={18} />
                </button>
                <button
                  onClick={() => setViewMode('List')}
                  className={cn("p-2 transition-all rounded-lg", viewMode === 'List' ? "bg-white text-blue-600 shadow-sm" : "text-slate-400 hover:bg-white/50 hover:text-slate-600")}
                >
                  <List size={18} />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-6 md:px-8 pb-24 md:pb-8 custom-scrollbar">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-8 py-6">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <SkeletonEventCard key={i} />
              ))}
            </div>
          ) : viewMode === 'Grid' ? (
            <motion.div 
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 py-6"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
            >
              <motion.button
                variants={itemVariants}
                onClick={() => navigate('/create-event')}
                className="group relative bg-white/40 backdrop-blur-sm rounded-[2.5rem] border-2 border-dashed border-slate-300 flex flex-col items-center justify-center aspect-square transition-all duration-300 hover:border-blue-400 hover:bg-blue-50/30 overflow-hidden"
              >
                <div className="w-20 h-20 rounded-[1.5rem] bg-white shadow-lg shadow-slate-200/50 flex items-center justify-center mb-6 z-10 group-hover:scale-110 group-hover:-translate-y-1 transition-all duration-300 border border-slate-100">
                  <Plus size={32} className="text-slate-400 group-hover:text-blue-500 transition-colors" />
                </div>
                <h4 className="font-black text-slate-700 text-lg z-10 group-hover:text-blue-600 transition-colors">{t('add_new_event')}</h4>
                <p className="text-sm text-slate-400 mt-2 font-medium z-10 max-w-[80%] text-center leading-relaxed">{t('start_new_collection')}</p>
                
                {/* Decorative background circle */}
                <div className="absolute inset-0 bg-gradient-to-tr from-blue-50/0 via-transparent to-blue-50/0 group-hover:from-blue-500/5 group-hover:to-purple-500/5 transition-all duration-500" />
              </motion.button>

              {filteredEvents.map(event => (
                <motion.div key={event.id} variants={itemVariants}>
                  <EventCard
                    event={event}
                    onDelete={handleDeleteClick}
                    onEdit={id => navigate(`/create-event?id=${id}`)}
                    onAddCollaborator={handleOpenCollaboratorModal}
                    onShare={id => navigate(`/share-event/${id}`)}
                    onUpload={handleUploadClick}
                  />
                </motion.div>
              ))}
            </motion.div>
          ) : (
            <motion.div 
              className="flex flex-col gap-4 py-6"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
            >
              {filteredEvents.map(event => (
                <motion.div key={event.id} variants={itemVariants}>
                  <EventListItem
                    event={event}
                    onDelete={handleDeleteClick}
                    onEdit={id => navigate(`/create-event?id=${id}`)}
                    onAddCollaborator={handleOpenCollaboratorModal}
                    onShare={id => navigate(`/share-event/${id}`)}
                    onUpload={handleUploadClick}
                  />
                </motion.div>
              ))}
              {filteredEvents.length === 0 && (
                <div className="col-span-full py-20 flex flex-col items-center justify-center text-center">
                   <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                      <Search size={40} className="text-slate-300" />
                   </div>
                   <h3 className="text-lg font-bold text-slate-900 mb-2">No events found</h3>
                   <p className="text-slate-500 max-w-xs">{t('no_events_found')}</p>
                </div>
              )}
            </motion.div>
          )}
        </main>
      </div>

      <Modal
        isOpen={isCollaboratorModalOpen}
        onClose={() => setIsCollaboratorModalOpen(false)}
        title={t('add_collaborator_modal_title')}
        className="max-w-md"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className={cn("absolute top-1/2 -translate-y-1/2 text-slate-400", isRTL ? "right-3" : "left-3")} size={16} />
            <input type="text" placeholder={t('search_team_members_placeholder')} value={collaboratorSearch} onChange={e => setCollaboratorSearch(e.target.value)} className={cn("w-full py-2.5 bg-slate-50/50 border border-slate-200/60 rounded-xl text-sm text-start font-medium focus:bg-white focus:border-blue-400 focus:ring-4 focus:ring-blue-100/50 shadow-inner transition-all", isRTL ? "pr-10 pl-4" : "pl-10 pr-4")} />
          </div>
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-50 custom-scrollbar pr-2">
            {filteredTeamMembers.map(member => {
              const isAdded = member.allowedEventIds?.includes(targetCollaboratorEvent?.id || '') ||
                targetCollaboratorEvent?.collaborators.some(url =>
                  url.includes(encodeURIComponent(member.firstName + ' ' + member.lastName))
                );

              return (
                <div key={member.id} className="py-3 flex items-center justify-between group hover:bg-slate-50/80 rounded-xl px-3 -mx-3 transition-colors border border-transparent hover:border-slate-100/50 hover:shadow-sm">
                  <div className="flex items-center gap-3 text-start">
                    <div className={cn("w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-bold shadow-sm ring-2 ring-white", member.avatarColor)}>{member.initials}</div>
                    <div>
                        <h4 className="text-xs font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{member.firstName} {member.lastName}</h4>
                        <p className="text-[10px] text-slate-500 font-medium">{member.email}</p>
                    </div>
                  </div>

                  {isAdded ? (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 px-3 py-1.5 bg-emerald-50 rounded-lg border border-emerald-100/50">
                        <Check size={12} strokeWidth={3} />
                        {t('added_label')}
                      </div>
                      <button
                        onClick={() => handleRemoveCollaborator(member)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 hover:border hover:border-red-100/50 transition-all"
                      >
                         <X size={14} strokeWidth={2.5}/>
                      </button>
                    </div>
                  ) : (
                     <button 
                        onClick={() => handleAddCollaborator(member)}
                        className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-[10px] font-bold hover:bg-blue-600 hover:shadow-md hover:shadow-blue-200 transition-all active:scale-95"
                     >
                        {t('add_btn')}
                     </button>
                  )}
                </div>
              );
            })}
             {filteredTeamMembers.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400 font-medium">No team members found</div>
             )}
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
         isOpen={isDeleteModalOpen}
         onClose={() => setIsDeleteModalOpen(false)}
         title="Delete Event"
         className="max-w-sm"
      > 
         <div className="text-center">
            <div className="w-20 h-20 bg-red-50/80 rounded-full flex items-center justify-center mx-auto mb-6 relative">
               <div className="absolute inset-0 bg-red-100/50 rounded-full animate-ping opacity-75" style={{ animationDuration: '3s' }} />
               <AlertTriangle size={32} className="text-red-500 relative z-10" strokeWidth={2.5} />
            </div>   
            <h3 className="text-xl font-bold text-slate-900 mb-2">Are you sure?</h3>
            <p className="text-sm text-slate-500 mb-8 leading-relaxed px-2">
               This will permanently delete this event and all its associated media. This action cannot be undone.
            </p>
            <div className="flex items-center gap-3">
               <Button variant="outline" onClick={() => setIsDeleteModalOpen(false)} className="flex-1 rounded-xl h-11 text-xs font-bold border-2 border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-all">Cancel</Button>
               <Button 
                  onClick={confirmDelete} 
                  isLoading={isDeleting}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white rounded-xl h-11 text-xs font-bold border-none shadow-lg shadow-red-200 hover:shadow-red-300 transition-all active:scale-95"
               >
                  Delete Event
               </Button>
            </div>
         </div>
      </Modal>
    </div>
  );
};

export default MyEventsPage;
