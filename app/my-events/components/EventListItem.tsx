
import React from 'react';
import {
  Calendar,
  Image as ImageIcon,
  Video,
  HardDrive,
  Settings,
  Share2,
  Trash2,
  UserPlus,
  ChevronRight,
  Upload
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../../utils/cn';
import { EventData } from './EventCard';
import { useTranslation } from '../../../contexts/LanguageContext';

interface EventListItemProps {
  event: EventData;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onUpload?: (id: string) => void;
  onShare?: (id: string) => void;
  onAddCollaborator?: (id: string) => void;
}

export const EventListItem: React.FC<EventListItemProps> = ({ event, onEdit, onDelete, onUpload, onShare, onAddCollaborator }) => {
  const navigate = useNavigate();
  const { t, isRTL } = useTranslation();
  const isPublished = event.status === 'Published';

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    onEdit?.(event.id);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete?.(event.id);
  };

  const handleUpload = (e: React.MouseEvent) => {
    e.stopPropagation();
    onUpload?.(event.id);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    onShare?.(event.id);
  };

  const handleAddCollaborator = (e: React.MouseEvent) => {
    e.stopPropagation();
    onAddCollaborator?.(event.id);
  };

  const handleViewClick = () => {
    // Create a URL-friendly slug from the title
    const slug = event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    navigate(`/events/${slug}`);
  };

  return (
    <div
      onClick={handleViewClick}
      className={cn("bg-white/70 backdrop-blur-xl border border-white/60 rounded-2xl p-3 sm:p-4 flex items-center gap-4 sm:gap-6 hover:shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:-translate-y-0.5 hover:border-blue-100/50 transition-all duration-300 group cursor-pointer relative overflow-hidden", isRTL && "flex-row-reverse")}
    >
      {/* Decorative gradient blob on hover */}
      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/0 via-purple-500/0 to-pink-500/0 group-hover:from-blue-50/50 group-hover:via-purple-50/50 group-hover:to-pink-50/50 transition-all duration-500 opacity-0 group-hover:opacity-100 pointer-events-none z-0" />

      {/* Thumbnail */}
      <div className="w-16 h-16 flex-shrink-0 rounded-xl overflow-hidden bg-slate-100 relative shadow-sm z-10">
        {event.imageUrl ? (
          <img
            src={event.imageUrl}
            alt={event.title}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
        ) : (
          <div className="w-full h-full bg-slate-50 flex items-center justify-center text-slate-300">
            <ImageIcon size={20} strokeWidth={1.5} />
          </div>
        )}
        <div className="absolute inset-0 bg-black/5" />
      </div>

      {/* Title & Date */}
      <div className={cn("flex-1 min-w-[150px] md:min-w-[200px] text-start z-10", isRTL ? "text-right" : "text-left")}>
        <h3 className="text-sm font-bold text-slate-900 truncate group-hover:text-blue-600 transition-colors drop-shadow-sm">{event.title}</h3>
        <div className={cn("flex items-center text-xs text-slate-500 mt-1.5 font-medium", isRTL && "flex-row-reverse")}>
          <Calendar size={13} className={isRTL ? "ml-2 text-slate-400" : "mr-2 text-slate-400"} />
          {event.date}
        </div>
      </div>

      {/* Status (Hidden on mobile) */}
      <div className="hidden md:flex flex-col items-center w-[100px] z-10">
        <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest mb-1.5 opacity-60">{t('status_header')}</span>
        <span className={cn(
          "px-2.5 py-1 rounded-xl text-[10px] font-bold uppercase tracking-wide border shadow-sm",
          isPublished
            ? "bg-emerald-50/80 text-emerald-600 border-emerald-100/50"
            : "bg-amber-50/80 text-amber-600 border-amber-100/50"
        )}>
          {t(event.status.toLowerCase())}
        </span>
      </div>

      {/* Collaborators (Hidden on tablet) */}
      <div className={cn("hidden lg:flex items-center -space-x-2 w-[120px] justify-center z-10", isRTL && "space-x-reverse")}>
        {event.collaborators.length > 0 ? (
          event.collaborators.slice(0, 3).map((url, i) => (
            <img key={i} src={url} className="w-8 h-8 rounded-full border-2 border-white ring-1 ring-slate-100/50 object-cover shadow-sm hover:scale-110 relative z-10 hover:z-20 transition-transform" alt="" />
          ))
        ) : (
          <div className="w-8 h-8 rounded-full border-2 border-white border-dashed bg-slate-50 flex items-center justify-center text-[10px] text-slate-400">-</div>
        )}
        {event.collaborators.length > 3 && (
          <div className="w-8 h-8 rounded-full bg-slate-100 border-2 border-white ring-1 ring-slate-100/50 flex items-center justify-center text-[9px] font-bold text-slate-500 shadow-sm hover:scale-110 z-10 transition-transform">
            +{event.collaborators.length - 3}
          </div>
        )}
      </div>

      {/* Metrics (Hidden on smaller laptops) */}
      <div className={cn("hidden xl:flex items-center gap-6 px-6 border-l border-r border-slate-200/50 mx-2 z-10", isRTL && "flex-row-reverse")}>
        <div className={cn("flex items-center gap-2 text-slate-600 min-w-[60px]", isRTL && "flex-row-reverse")}>
          <div className="p-1.5 bg-white shadow-sm rounded-lg text-slate-400 border border-slate-100"><ImageIcon size={13} strokeWidth={2.5} /></div>
          <span className="text-xs font-bold text-slate-700">{event.stats.photos}</span>
        </div>
        <div className={cn("flex items-center gap-2 text-slate-600 min-w-[60px]", isRTL && "flex-row-reverse")}>
          <div className="p-1.5 bg-white shadow-sm rounded-lg text-slate-400 border border-slate-100"><Video size={13} strokeWidth={2.5} /></div>
          <span className="text-xs font-bold text-slate-700">{event.stats.videos}</span>
        </div>
        <div className={cn("flex items-center gap-2 text-slate-600 min-w-[80px]", isRTL && "flex-row-reverse")}>
          <div className="p-1.5 bg-white shadow-sm rounded-lg text-slate-400 border border-slate-100"><HardDrive size={13} strokeWidth={2.5} /></div>
          <span className="text-xs font-bold text-slate-700">{event.stats.size}</span>
        </div>
      </div>

      {/* Actions */}
      <div className={cn("flex items-center gap-1 sm:gap-2 border-l border-slate-200/50 pl-4 sm:pl-6 md:border-none md:pl-0 z-10", isRTL && "flex-row-reverse border-l-0 border-r pr-4 sm:pr-6 md:pr-0")}>
        <div className={cn("hidden sm:flex items-center gap-1", isRTL ? "ml-2" : "mr-2")}>
          <button onClick={handleAddCollaborator} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50/80 rounded-xl transition-all" title="Add Collaborator">
            <UserPlus size={16} strokeWidth={2.5} />
          </button>
          <button
            onClick={handleUpload}
            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50/80 rounded-xl transition-all"
            title="Upload"
          >
            <Upload size={16} strokeWidth={2.5} />
          </button>
          <button
            onClick={handleShare}
            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50/80 rounded-xl transition-all"
            title="Share"
          >
            <Share2 size={16} strokeWidth={2.5} />
          </button>
          <button
            onClick={handleEdit}
            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50/80 rounded-xl transition-all"
            title="Settings"
          >
            <Settings size={16} strokeWidth={2.5} />
          </button>
          <button
            onClick={handleDelete}
            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50/80 rounded-xl transition-all"
            title="Delete"
          >
            <Trash2 size={16} strokeWidth={2.5} />
          </button>
        </div>

        {/* Mobile menu substitute could go here, but focusing on View Button */}
        <button
          onClick={(e) => { e.stopPropagation(); handleViewClick(); }}
          className={cn("bg-slate-900 hover:bg-blue-600 text-white text-[11px] font-bold py-2.5 px-4 rounded-xl transition-all shadow-sm shadow-slate-200 hover:shadow-blue-200 active:scale-95 flex items-center whitespace-nowrap", isRTL ? "mr-auto md:mr-2" : "ml-auto md:ml-2")}
        >
          {t('view_btn')}
          <ChevronRight size={14} strokeWidth={3} className={cn("opacity-80", isRTL ? "mr-1 rotate-180" : "ml-1")} />
        </button>
      </div>
    </div>
  );
};
