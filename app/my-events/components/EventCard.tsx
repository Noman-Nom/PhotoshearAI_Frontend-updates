
import React from 'react';
import {
  Calendar,
  Image as ImageIcon,
  Video,
  HardDrive,
  Share2,
  Trash2,
  UserPlus,
  Upload
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../../utils/cn';
import { useTranslation } from '../../../contexts/LanguageContext';

export interface EventData {
  id: string;
  title: string;
  date: string;
  status: 'Published' | 'Draft';
  imageUrl: string;
  stats: {
    photos: number;
    videos: number;
    size: string;
  };
  collaborators: string[];
}

interface EventCardProps {
  event: EventData;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onUpload?: (id: string) => void;
  onShare?: (id: string) => void;
  onAddCollaborator?: (id: string) => void;
}

export const EventCard: React.FC<EventCardProps> = ({ event, onEdit, onDelete, onShare, onAddCollaborator, onUpload }) => {
  const navigate = useNavigate();
  const { t, isRTL } = useTranslation();
  const isPublished = event.status === 'Published';
  const [imageError, setImageError] = React.useState(false);

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onEdit?.(event.id);
  };

  const handleViewClick = () => {
    const slug = event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    navigate(`/events/${slug}`);
  };

  return (
    <div
      onClick={handleViewClick}
      className="group bg-white/70 backdrop-blur-xl rounded-[2rem] border-2 border-white/60 overflow-hidden hover:shadow-[0_20px_40px_-15px_rgba(0,0,0,0.05)] hover:-translate-y-1 hover:border-blue-100/50 transition-all duration-500 flex flex-col cursor-pointer shadow-sm aspect-square relative"
    >
      {/* Decorative gradient blob on hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/0 via-purple-500/0 to-pink-500/0 group-hover:from-blue-500/5 group-hover:via-purple-500/5 group-hover:to-pink-500/5 transition-all duration-500 opacity-0 group-hover:opacity-100 pointer-events-none z-0" />

      {/* Image Section */}
      <div className="relative flex-1 w-full overflow-hidden p-2 pb-0 z-10">
        <div className="w-full h-full relative rounded-[1.5rem] overflow-hidden shadow-sm">
          {event.imageUrl && !imageError ? (
            <img
              src={event.imageUrl}
              alt={event.title}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 bg-slate-50"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="w-full h-full bg-slate-50 flex flex-col items-center justify-center text-slate-300">
              <ImageIcon size={48} strokeWidth={1} />
              <span className="text-[10px] font-bold mt-2 uppercase tracking-wide opacity-60">No Cover</span>
            </div>
          )}

          {/* Status Badge */}
          <div className={cn("absolute top-3 z-20", isRTL ? "right-3" : "left-3")}>
            <span className={cn(
              "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider shadow-sm backdrop-blur-md border border-white/20",
              isPublished
                ? "bg-emerald-500/90 text-white"
                : "bg-amber-500/90 text-white"
            )}>
              {t(event.status.toLowerCase())}
            </span>
          </div>

          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/20 to-transparent" />

          {/* Text over Image */}
          <div className={cn("absolute bottom-4 left-4 right-4 text-white text-start z-20", isRTL ? "text-right" : "text-left")}>
            <h3 className="text-lg font-bold leading-tight mb-1 truncate drop-shadow-md">{event.title}</h3>
            <div className={cn("flex items-center text-[10px] font-bold text-white/90 drop-shadow-sm", isRTL && "flex-row-reverse")}>
              <Calendar size={12} className={isRTL ? "ml-1.5" : "mr-1.5"} />
              {event.date}
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className={cn("px-4 py-3 flex items-center justify-between flex-shrink-0 z-10", isRTL && "flex-row-reverse")}>
        <div className={cn("flex -space-x-2 overflow-hidden", isRTL && "space-x-reverse")}>
          {event.collaborators.slice(0, 3).map((url, i) => (
            <img key={i} src={url} className="w-6 h-6 rounded-full border-2 border-white object-cover shadow-sm relative z-10 hover:z-20 hover:scale-110 transition-transform" alt="" />
          ))}
          {event.collaborators.length > 3 && (
            <div className="w-6 h-6 rounded-full bg-slate-100 border-2 border-white flex items-center justify-center text-[8px] font-bold text-slate-600 shadow-sm z-10 hover:scale-110 transition-transform">+{event.collaborators.length - 3}</div>
          )}
          {event.collaborators.length === 0 && <div className="w-6 h-6 rounded-full bg-slate-50 border-2 border-white border-dashed shadow-sm" />}
        </div>

        <div className={cn("flex items-center gap-3 text-slate-400", isRTL && "flex-row-reverse")}>
          <div className={cn("flex items-center gap-1.5", isRTL && "flex-row-reverse")}>
            <ImageIcon size={14} className="text-slate-400" strokeWidth={2.5} />
            <span className="text-[10px] font-bold text-slate-600">{event.stats.photos}</span>
          </div>
          <div className={cn("flex items-center gap-1.5", isRTL && "flex-row-reverse")}>
            <Video size={14} className="text-slate-400" strokeWidth={2.5} />
            <span className="text-[10px] font-bold text-slate-600">{event.stats.videos}</span>
          </div>
          <div className={cn("flex items-center gap-1.5", isRTL && "flex-row-reverse")}>
            <HardDrive size={14} className="text-slate-400" strokeWidth={2.5} />
            <span className="text-[10px] font-bold text-slate-600">{event.stats.size}</span>
          </div>
        </div>
      </div>

      {/* Action Row - Optimized to prevent overlapping */}
      <div className={cn("px-4 pb-4 flex items-center gap-2 flex-shrink-0 z-10", isRTL && "flex-row-reverse")}>
        <button
          onClick={(e) => { e.stopPropagation(); handleViewClick(); }}
          className="flex-1 bg-slate-900 hover:bg-blue-600 text-white text-[10px] font-bold py-2.5 rounded-xl transition-all shadow-sm shadow-slate-200 hover:shadow-blue-200 active:scale-95 whitespace-nowrap"
        >
          {t('view_btn')}
        </button>
        <button
          onClick={handleEditClick}
          className="flex-1 bg-white border-2 border-slate-100 hover:border-slate-300 hover:bg-slate-50 text-slate-700 text-[10px] font-bold py-2.5 rounded-xl transition-all active:scale-95 whitespace-nowrap"
        >
          {t('edit_btn')}
        </button>

        <div className={cn("flex items-center gap-0.5", isRTL && "flex-row-reverse")}>
          <button
            onClick={(e) => { e.stopPropagation(); onAddCollaborator?.(event.id); }}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
            title="Add Collaborator"
          >
            <UserPlus size={16} strokeWidth={2.5} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onUpload?.(event.id); }}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
            title="Upload"
          >
            <Upload size={16} strokeWidth={2.5} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onShare?.(event.id); }}
            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
            title="Share"
          >
            <Share2 size={16} strokeWidth={2.5} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete?.(event.id); }}
            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
            title="Delete Event"
          >
            <Trash2 size={16} strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </div>
  );
};
