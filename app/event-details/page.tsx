
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ArrowLeft,
    Search,
    Upload,
    Download,
    Plus,
    ChevronRight,
    ChevronLeft,
    FolderOpen,
    Pencil,
    Trash2,
    AlertTriangle,
    Play,
    FileVideo,
    Grid,
    Users,
    Check,
    X,
    Image as ImageIcon,
    Share2,
    Globe,
    Lock,
    ArrowUpDown,
    Menu,
    Eye,
    EyeOff,
    Film,
    MessageSquare,
    Paperclip,
    Smile,
    Send,
    MoreHorizontal,
    Search as SearchIcon,
    Filter,
    ChevronDown,
    Sparkles,
    Scan,
    User as UserIcon,
    UserX,
    Maximize2,
    Move,
    Camera
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { cn } from '../../utils/cn';
import { Sidebar } from '../../components/shared/Sidebar';
import { useEvents } from '../../contexts/EventsContext';
import { collectionsApi, mediaApi, facesApi, PersonResponse } from '../../services/eventsApi';
import { SHARED_EVENTS, SharedEvent, SharedCollection, SharedMediaItem, saveEventsToStorage } from '../../constants';
import { formatBytes } from '../../utils/formatters';
import { downloadMediaWithBranding } from '../../utils/imageProcessor';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

import { brandingApi } from '../../services/brandingApi';
import { uploadEventMedia, uploadAsset } from '../../utils/api';
import eventsApi from '../../services/eventsApi';

// Helper to match slug to title
const createSlug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

interface FaceGroup {
    id: string;
    name: string;
    thumbnailUrl: string;
    items: SharedMediaItem[];
}

const EventDetailsPage: React.FC = () => {
    const { slug, collectionSlug } = useParams<{ slug: string; collectionSlug?: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { success, error: toastError } = useToast();
    const { events, publishEvent, unpublishEvent } = useEvents();
    const [event, setEvent] = useState<SharedEvent | null>(null);
    const [activeCollectionId, setActiveCollectionId] = useState<string>('');
    const [activeBranding, setActiveBranding] = useState<any>(null);

    // Responsive sidebar toggle
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    // Search State
    const [searchQuery, setSearchQuery] = useState('');

    // Media Type Filter State
    const [mediaTypeFilter, setMediaTypeFilter] = useState<'all' | 'photo' | 'video'>('all');

    // Sort State
    const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'az' | 'za'>('newest');

    // Drag and Drop State
    const [isDragging, setIsDragging] = useState(false);

    // Add Collection State
    const [isAddCollectionModalOpen, setIsAddCollectionModalOpen] = useState(false);
    const [newCollectionName, setNewCollectionName] = useState('');

    // Edit/Delete Collection State
    const [isEditCollectionModalOpen, setIsEditCollectionModalOpen] = useState(false);
    const [isDeleteCollectionModalOpen, setIsDeleteCollectionModalOpen] = useState(false);

    // Unpublish Confirmation Modal State
    const [isUnpublishModalOpen, setIsUnpublishModalOpen] = useState(false);

    // Bulk Delete State
    const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);

    // Move Media Modal State
    const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
    const [moveSearchQuery, setMoveSearchQuery] = useState('');
    const [selectedDestinationId, setSelectedDestinationId] = useState<string | null>(null);
    const [isCreatingInMove, setIsCreatingInMove] = useState(false);
    const [newMoveCollectionName, setNewMoveCollectionName] = useState('');

    // Track which collection is being acted upon
    const [targetCollectionId, setTargetCollectionId] = useState<string | null>(null);

    const [editingName, setEditingName] = useState('');

    // View Mode
    const [viewMode, setViewMode] = useState<'grid' | 'face'>('grid');

    // Face View State
    const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    // Media Selection & Actions
    const [selectedMediaIds, setSelectedMediaIds] = useState<Set<string>>(new Set());
    const [mediaToDelete, setMediaToDelete] = useState<SharedMediaItem | null>(null);

    // Upload Logic
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });
    const [personGroups, setPersonGroups] = useState<PersonResponse[]>([]);
    const [selectedPersonPhotos, setSelectedPersonPhotos] = useState<SharedMediaItem[]>([]);

    const activeCollection = event?.collections.find(c => c.id === activeCollectionId);
    const targetCollection = event?.collections.find(c => c.id === targetCollectionId);
    const collectionIdsKey = useMemo(
        () => (event?.collections || []).map(c => c.id).sort().join('|'),
        [event?.collections]
    );

    const coverInputRef = useRef<HTMLInputElement>(null);
    const [isUpdatingCover, setIsUpdatingCover] = useState(false);

    // Computed totals from collections (more reliable than event.totalXXX if those are stale)
    const effectiveTotalPhotos = useMemo(() => {
        if (!event) return 0;
        const fromCollections = event.collections.reduce((sum, col) => sum + col.photoCount, 0);
        return Math.max(event.totalPhotos, fromCollections);
    }, [event]);

    const effectiveTotalVideos = useMemo(() => {
        if (!event) return 0;
        const fromCollections = event.collections.reduce((sum, col) => sum + col.videoCount, 0);
        return Math.max(event.totalVideos, fromCollections);
    }, [event]);

    const fetchEventData = async () => {
        if (!slug) return;

        const apiEvent = events.find(e => createSlug(e.title) === slug);
        if (!apiEvent) return;

        try {
            // Fetch full event details to get latest counts and cover
            const fullEvent = await eventsApi.getById(apiEvent.id);

            const mappedCollections: SharedCollection[] = fullEvent.collections.map(c => ({
                id: c.id,
                title: c.title,
                photoCount: c.photo_count,
                videoCount: c.video_count,
                thumbnailUrl: c.thumbnail_url || undefined,
                isDefault: c.is_default,
                items: []
            }));

            const mappedEvent: SharedEvent = {
                id: fullEvent.id,
                workspaceId: fullEvent.workspace_id,
                title: fullEvent.title,
                date: fullEvent.event_date,
                status: fullEvent.status === 'published' ? 'Published' : 'Draft',
                coverUrl: fullEvent.cover_url || '',
                totalPhotos: fullEvent.total_photos,
                totalVideos: fullEvent.total_videos,
                totalSizeBytes: fullEvent.total_size_bytes,
                collections: mappedCollections,
                collaborators: fullEvent.collaborators.map(c => c.team_member_id),
                description: fullEvent.description || '',
                type: fullEvent.event_type || 'conference',
                branding: fullEvent.branding_enabled,
                brandingId: fullEvent.branding_id || undefined
            };

            setEvent(mappedEvent);

            if (mappedCollections.length > 0) {
                const defaultCollection = mappedCollections.find(c => c.isDefault) || mappedCollections[0];
                const defaultSlug = createSlug(defaultCollection.title);

                // We no longer set activeCollectionId or navigate here. 
                // We let a separate effect handle URL sync based on the loaded event.
            } else {
                setActiveCollectionId('');
            }
        } catch (err) {
            console.error("Failed to fetch full event", err);
        }
    };

    // Note: Removed collectionSlug from dependencies so we don't refetch the event on every sidebar click!
    useEffect(() => {
        fetchEventData();
    }, [slug, events]);

    // Separate effect to handle collection navigation
    useEffect(() => {
        if (!event || event.collections.length === 0) return;

        let match;
        if (collectionSlug) {
            match = event.collections.find(c => createSlug(c.title) === collectionSlug);
        }

        if (match) {
            setActiveCollectionId(match.id);
        } else {
            const defaultCollection = event.collections.find(c => c.isDefault) || event.collections[0];
            if (defaultCollection && slug) {
                navigate(`/events/${slug}/${createSlug(defaultCollection.title)}`, { replace: true });
            }
        }
    }, [event?.id, collectionSlug, slug, navigate, event?.collections.length]);

    // Fetch Media Items for Active Collection
    useEffect(() => {
        if (!activeCollectionId || !event) return;

        const activeCol = event.collections.find(c => c.id === activeCollectionId);
        // Identify "All Photos" by default flag or title convention
        const isAllPhotos = activeCol?.isDefault || activeCol?.title.toLowerCase() === 'all photos';

        const fetchMedia = async () => {
            try {
                let allItems: SharedMediaItem[] = [];

                if (isAllPhotos) {
                     // Aggregation Mode: Fetch from ALL collections to simulate "All Photos" view
                     const collectionIds = event.collections.map(c => c.id);
                     
                     // Fetch all in parallel, retaining the collection ID
                     const promises = collectionIds.map(id => 
                         mediaApi.list(id, { pageSize: 100 })
                             .then(res => ({ id, items: res.items }))
                             .catch(err => {
                                 console.warn(`Failed to fetch media for collection ${id}`, err);
                                 return { id, items: [] };
                             })
                     );

                     const results = await Promise.all(promises);
                     
                     // Flatten and Map for the "All Photos" list
                     const flatItems = results.map(r => r.items).flat();
                     
                     // De-duplicate by ID (in case backend links generic items to multiple collections)
                     const seenIds = new Set<string>();
                     const uniqueItems: SharedMediaItem[] = [];
                     
                     flatItems.forEach(m => {
                         if (!seenIds.has(m.id)) {
                             seenIds.add(m.id);
                             uniqueItems.push({
                                id: m.id,
                                type: m.media_type,
                                url: m.url,
                                thumbnailUrl: m.thumbnail_url,
                                name: m.filename,
                                sizeBytes: m.size_bytes,
                                dateAdded: m.created_at,
                                processing_status: m.processing_status as any
                            });
                         }
                     });
                     
                     // Calculate fresh counts based on actual items for the All Photos pseudo-collection
                     const pCount = uniqueItems.filter(i => i.type === 'photo').length;
                     const vCount = uniqueItems.filter(i => i.type === 'video').length;

                     setEvent(prev => {
                        if (!prev) return null;
                        const newCollections = prev.collections.map(c => {
                            // Find the individual fetch result for this nested collection
                            const colResult = results.find(r => r.id === c.id);
                            
                            // If this is the active "All Photos" collection we clicked on
                            if (c.id === activeCollectionId) {
                                return {
                                    ...c,
                                    items: uniqueItems,
                                    photoCount: pCount,
                                    videoCount: vCount
                                };
                            } 
                            
                            // Otherwise, update the other collections' stats in the background so they show correctly in the sidebar!
                            if (colResult) {
                                return {
                                    ...c,
                                    photoCount: colResult.items.filter((i: any) => i.media_type === 'photo').length,
                                    videoCount: colResult.items.filter((i: any) => i.media_type === 'video').length
                                };
                            }
                            return c;
                        });
                        
                        return { ...prev, collections: newCollections };
                     });

                } else {
                    // Standard single collection fetch
                    const response = await mediaApi.list(activeCollectionId, { pageSize: 100 });
                    const singleItems = response.items.map(m => ({
                        id: m.id,
                        type: m.media_type,
                        url: m.url,
                        thumbnailUrl: m.thumbnail_url,
                        name: m.filename,
                        sizeBytes: m.size_bytes,
                        dateAdded: m.created_at,
                        processing_status: m.processing_status as any
                    }));

                    const pCount = singleItems.filter(i => i.type === 'photo').length;
                    const vCount = singleItems.filter(i => i.type === 'video').length;

                    setEvent(prev => {
                        if (!prev) return null;
                        const newCollections = prev.collections.map(c => {
                            if (c.id === activeCollectionId) {
                                return {
                                    ...c,
                                    items: singleItems,
                                    photoCount: pCount, 
                                    videoCount: vCount  
                                };
                            }
                            return c;
                        });
                        
                        return { ...prev, collections: newCollections };
                    });
                }
            } catch (e) {
                console.error("Failed to fetch media", e);
            }
        };
        fetchMedia();
    }, [activeCollectionId, event?.id, collectionIdsKey]);

    // Poll for media processing status
    useEffect(() => {
        if (!activeCollectionId || !event) return;

        const activeCol = event.collections.find(c => c.id === activeCollectionId);
        // Identify "All Photos" by default flag or title convention
        const isAllPhotos = activeCol?.isDefault || activeCol?.title.toLowerCase() === 'all photos';

        const processingItems = activeCollection?.items.filter(
            item => item.processing_status === 'pending' || item.processing_status === 'processing'
        ) || [];

        if (processingItems.length === 0) return;

        const pollInterval = setInterval(async () => {
            try {
                let currentItems: SharedMediaItem[] = [];
                let groupedResults: { id: string, items: any[] }[] = [];

                if (isAllPhotos) {
                     // Aggregation Mode Polling: Fetch from ALL collections to simulate "All Photos" view
                     const collectionIds = event.collections.map(c => c.id);
                     const promises = collectionIds.map(id => 
                         mediaApi.list(id, { pageSize: 100 })
                             .then(res => ({ id, items: res.items }))
                             .catch(() => ({ id, items: [] })) 
                     );

                     groupedResults = await Promise.all(promises);
                     const flatItems = groupedResults.map(r => r.items).flat();
                     
                     const seenIds = new Set<string>();
                     currentItems = [];
                     
                     flatItems.forEach(m => {
                         if (!seenIds.has(m.id)) {
                             seenIds.add(m.id);
                             currentItems.push({
                                id: m.id,
                                type: m.media_type,
                                url: m.url,
                                thumbnailUrl: m.thumbnail_url,
                                name: m.filename,
                                sizeBytes: m.size_bytes,
                                dateAdded: m.created_at,
                                processing_status: m.processing_status as any
                            });
                         }
                     });
                } else {
                    const response = await mediaApi.list(activeCollectionId, { pageSize: 100 });
                    currentItems = response.items.map(m => ({
                        id: m.id,
                        type: m.media_type,
                        url: m.url,
                        thumbnailUrl: m.thumbnail_url,
                        name: m.filename,
                        sizeBytes: m.size_bytes,
                        dateAdded: m.created_at,
                        processing_status: m.processing_status as any
                    }));
                }

                // Check if any status changed
                const anyChanged = currentItems.some(item => {
                    const localItem = activeCollection?.items.find(i => i.id === item.id);
                    // Standard check: if local has different status from remote
                    if (localItem && localItem.processing_status !== item.processing_status) {
                        return true;
                    }
                    // If items length changed unexpectedly, we should update
                    return false;
                });
                
                // Or if count changed (e.g. backend processed more)
                const countChanged = currentItems.length !== (activeCollection?.items.length || 0);

                if (anyChanged || countChanged) {
                    const pCount = currentItems.filter(i => i.type === 'photo').length;
                    const vCount = currentItems.filter(i => i.type === 'video').length;

                    setEvent(prev => {
                        if (!prev) return null;
                        const newCollections = prev.collections.map(c => {
                            if (isAllPhotos) {
                                const colResult = groupedResults.find(r => r.id === c.id);
                                if (c.id === activeCollectionId) {
                                    return {
                                        ...c,
                                        items: currentItems,
                                        photoCount: pCount, 
                                        videoCount: vCount 
                                    };
                                }
                                if (colResult) {
                                    return {
                                        ...c,
                                        photoCount: colResult.items.filter((i: any) => i.media_type === 'photo').length,
                                        videoCount: colResult.items.filter((i: any) => i.media_type === 'video').length
                                    };
                                }
                            } else {
                                if (c.id === activeCollectionId) {
                                    return {
                                        ...c,
                                        items: currentItems,
                                        photoCount: pCount, 
                                        videoCount: vCount 
                                    };
                                }
                            }
                            return c;
                        });
                        return { ...prev, collections: newCollections };
                    });
                }
            } catch (e) {
                console.error("Failed to poll media status", e);
            }
        }, 5000); // Poll every 5 seconds

        return () => clearInterval(pollInterval);
    }, [activeCollectionId, activeCollection?.items.length, event?.id, collectionIdsKey]);

    // Fetch Real Face Analysis when switching to face mode
    useEffect(() => {
        if (viewMode === 'face' && event?.id) {
            setIsAnalyzing(true);
            const fetchPersons = async () => {
                try {
                    const response = await facesApi.listPersons(event.id);
                    setPersonGroups(response.items);
                } catch (e) {
                    console.error("Failed to fetch persons", e);
                } finally {
                    setIsAnalyzing(false);
                }
            };
            fetchPersons();
        }
    }, [viewMode, event?.id, activeCollectionId]);

    // Fetch Photos for Selected Person
    useEffect(() => {
        if (selectedPersonId && event?.id) {
            const fetchPhotos = async () => {
                try {
                    const response = await facesApi.getPersonPhotos(event.id, selectedPersonId);
                    setSelectedPersonPhotos(response.items.map(m => ({
                        id: m.media_id || m.face_id,
                        type: m.media_type,
                        url: m.media_url,
                        thumbnailUrl: m.thumbnail_url || m.media_url,
                        name: m.filename,
                        sizeBytes: m.size_bytes,
                        dateAdded: m.created_at ? new Date(m.created_at).toLocaleDateString() : 'Unknown'
                    })));
                } catch (e) {
                    console.error("Failed to fetch person photos", e);
                }
            };
            fetchPhotos();
        } else {
            setSelectedPersonPhotos([]);
        }
    }, [selectedPersonId, event?.id]);

    // Load Branding Configuration
    useEffect(() => {
        const fetchBranding = async () => {
            if (event?.branding && event.brandingId) {
                try {
                    // Try fetching from API
                    const brand = await brandingApi.getById(event.brandingId);
                    if (brand && brand.status === 'active') {
                        setActiveBranding(brand);
                    } else {
                        setActiveBranding(null);
                    }
                } catch (e) {
                    console.error("Failed to load branding", e);
                    setActiveBranding(null);
                }
            } else {
                setActiveBranding(null);
            }
        };

        fetchBranding();
    }, [event?.branding, event?.brandingId]);

    // Reset selection when changing collection
    useEffect(() => {
        setSelectedMediaIds(new Set());
        setSearchQuery('');
        setIsMobileSidebarOpen(false);
        setSelectedPersonId(null);
    }, [activeCollectionId]);

    const navigateToCollection = (collection: SharedCollection) => {
        if (slug) {
            const cSlug = createSlug(collection.title);
            navigate(`/events/${slug}/${cSlug}`);
        }
    };

    const getWatermarkPositionClass = (pos: string) => {
        switch (pos) {
            case 'top-left': return 'top-3 left-3';
            case 'top-center': return 'top-3 left-1/2 -translate-x-1/2';
            case 'top-right': return 'top-3 right-3';
            case 'center-left': return 'top-1/2 left-3 -translate-y-1/2';
            case 'center': return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
            case 'center-right': return 'top-1/2 right-3 -translate-y-1/2';
            case 'bottom-left': return 'bottom-3 left-3';
            case 'bottom-center': return 'bottom-3 left-1/2 -translate-x-1/2';
            case 'bottom-right': return 'bottom-3 right-3';
            default: return 'top-3 right-3';
        }
    };

    const getProcessedItems = () => {
        if (!activeCollection) return [];

        // Filter by search AND media type
        let items = activeCollection.items.filter(item => {
            const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesType = mediaTypeFilter === 'all' ? true : item.type === mediaTypeFilter;
            return matchesSearch && matchesType;
        });

        switch (sortOrder) {
            case 'newest':
                items.sort((a, b) => {
                    const getTs = (id: string) => {
                        const parts = id.split('_');
                        return parts.length >= 2 ? parseInt(parts[1]) : 0;
                    };
                    return getTs(b.id) - getTs(a.id);
                });
                break;
            case 'oldest':
                items.sort((a, b) => {
                    const getTs = (id: string) => {
                        const parts = id.split('_');
                        return parts.length >= 2 ? parseInt(parts[1]) : 0;
                    };
                    return getTs(a.id) - getTs(b.id);
                });
                break;
            case 'az':
                items.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case 'za':
                items.sort((a, b) => b.name.localeCompare(a.name));
                break;
        }
        return items;
    };

    // --- FACE GROUPING LOGIC ---
    const faceGroups = useMemo(() => {
        if (personGroups.length > 0) {
            return personGroups.map(p => ({
                id: p.id,
                name: p.name || `Person #${p.id.slice(0, 4)}`,
                thumbnailUrl: p.thumbnail_url || '',
                items: Array(p.media_count).fill({}) as SharedMediaItem[] // Placeholder array for count, real items fetchable via getPersonPhotos
            }));
        }

        // Fallback for empty state
        return [];
    }, [personGroups]);

    const selectedPerson = useMemo(() => {
        return faceGroups.find(g => g.id === selectedPersonId) || null;
    }, [faceGroups, selectedPersonId]);

    const handleCreateCollection = async () => {
        if (!newCollectionName.trim() || !event || !slug) return;

        const tempId = `temp_${Date.now()}`;
        const newCollection: SharedCollection = {
            id: tempId,
            title: newCollectionName.trim(),
            photoCount: 0,
            videoCount: 0,
            items: []
        };

        // Optimistic update
        setEvent(prev => {
            if (!prev) return null;
            return { ...prev, collections: [...prev.collections, newCollection] };
        });

        const dbEventIndex = SHARED_EVENTS.findIndex(e => e.id === event.id);
        if (dbEventIndex !== -1) {
            SHARED_EVENTS[dbEventIndex].collections.push(newCollection);
            saveEventsToStorage();
        }

        const originalName = newCollectionName.trim();
        setNewCollectionName('');
        setIsAddCollectionModalOpen(false);

        try {
            const apiCollection = await collectionsApi.create(event.id, {
                title: originalName,
            });

            // Replace temp ID
            setEvent(prev => {
                if (!prev) return null;
                return {
                    ...prev,
                    collections: prev.collections.map(c =>
                        c.id === tempId ? { ...c, id: apiCollection.id } : c
                    )
                };
            });

            if (dbEventIndex !== -1) {
                const colIndex = SHARED_EVENTS[dbEventIndex].collections.findIndex(c => c.id === tempId);
                if (colIndex !== -1) {
                    SHARED_EVENTS[dbEventIndex].collections[colIndex].id = apiCollection.id;
                    saveEventsToStorage();
                }
            }

            success('Collection created');
            const cSlug = createSlug(apiCollection.title);
            navigate(`/events/${slug}/${cSlug}`);
        } catch (error) {
            console.error('Failed to create collection:', error);
            toastError('Failed to create collection');
            // Revert
            setEvent(prev => {
                if (!prev) return null;
                return { ...prev, collections: prev.collections.filter(c => c.id !== tempId) };
            });
            if (dbEventIndex !== -1) {
                SHARED_EVENTS[dbEventIndex].collections = SHARED_EVENTS[dbEventIndex].collections.filter(c => c.id !== tempId);
                saveEventsToStorage();
            }
        }
    };

    const initiateEdit = (collection: SharedCollection, e?: React.MouseEvent) => {
        e?.stopPropagation();
        setTargetCollectionId(collection.id);
        setEditingName(collection.title);
        setIsEditCollectionModalOpen(true);
    };

    const initiateDelete = (collection: SharedCollection, e?: React.MouseEvent) => {
        if (collection.isDefault) return;
        e?.stopPropagation();
        setTargetCollectionId(collection.id);
        setIsDeleteCollectionModalOpen(true);
    };

    const handleEditCollection = async () => {
        if (!event || !targetCollectionId || !editingName.trim()) return;

        const originalTitle = event.collections.find(c => c.id === targetCollectionId)?.title;

        // Optimistic update
        const dbEventIndex = SHARED_EVENTS.findIndex(e => e.id === event.id);
        if (dbEventIndex !== -1) {
            const colIndex = SHARED_EVENTS[dbEventIndex].collections.findIndex(c => c.id === targetCollectionId);
            if (colIndex !== -1) {
                SHARED_EVENTS[dbEventIndex].collections[colIndex].title = editingName.trim();
                saveEventsToStorage();
            }
        }

        const newSlug = createSlug(editingName.trim());

        setEvent(prev => {
            if (!prev) return null;
            return {
                ...prev,
                collections: prev.collections.map(c =>
                    c.id === targetCollectionId ? { ...c, title: editingName.trim() } : c
                )
            };
        });

        setIsEditCollectionModalOpen(false);
        if (targetCollectionId === activeCollectionId && slug) {
            navigate(`/events/${slug}/${newSlug}`, { replace: true });
        }
        setTargetCollectionId(null);

        // Call API
        try {
            await collectionsApi.update(event.id, targetCollectionId, { title: editingName.trim() });
        } catch (error) {
            console.error('Failed to update collection:', error);
            // Revert on failure
            setEvent(prev => {
                if (!prev) return null;
                return {
                    ...prev,
                    collections: prev.collections.map(c =>
                        c.id === targetCollectionId ? { ...c, title: originalTitle || '' } : c
                    )
                };
            });
            if (dbEventIndex !== -1) {
                const colIndex = SHARED_EVENTS[dbEventIndex].collections.findIndex(c => c.id === targetCollectionId);
                if (colIndex !== -1) {
                    SHARED_EVENTS[dbEventIndex].collections[colIndex].title = originalTitle || '';
                    saveEventsToStorage();
                }
            }
        }
    };

    const handleDeleteCollection = async () => {
        if (!event || !targetCollectionId || !slug) return;

        const collectionToDelete = event.collections.find(c => c.id === targetCollectionId);
        if (!collectionToDelete || collectionToDelete.isDefault) return;

        const photosToRemove = collectionToDelete.photoCount;
        const videosToRemove = collectionToDelete.videoCount;
        const sizeToRemove = collectionToDelete.items.reduce((acc, item) => acc + item.sizeBytes, 0);

        const newTotalPhotos = Math.max(0, event.totalPhotos - photosToRemove);
        const newTotalVideos = Math.max(0, event.totalVideos - videosToRemove);
        const newTotalSize = Math.max(0, event.totalSizeBytes - sizeToRemove);

        // Store for potential rollback
        const originalCollections = [...event.collections];
        const originalStats = { totalPhotos: event.totalPhotos, totalVideos: event.totalVideos, totalSizeBytes: event.totalSizeBytes };

        // Optimistic update
        const dbEventIndex = SHARED_EVENTS.findIndex(e => e.id === event.id);
        if (dbEventIndex !== -1) {
            SHARED_EVENTS[dbEventIndex].totalPhotos = newTotalPhotos;
            SHARED_EVENTS[dbEventIndex].totalVideos = newTotalVideos;
            SHARED_EVENTS[dbEventIndex].totalSizeBytes = newTotalSize;
            SHARED_EVENTS[dbEventIndex].collections = SHARED_EVENTS[dbEventIndex].collections.filter(c => c.id !== targetCollectionId);
            saveEventsToStorage();
        }

        const newCollections = event.collections.filter(c => c.id !== targetCollectionId);

        setEvent(prev => {
            if (!prev) return null;
            return {
                ...prev,
                collections: newCollections,
                totalPhotos: newTotalPhotos,
                totalVideos: newTotalVideos,
                totalSizeBytes: newTotalSize
            };
        });

        if (targetCollectionId === activeCollectionId) {
            const defaultCol = newCollections.find(c => c.isDefault) || newCollections[0];
            if (defaultCol) {
                navigate(`/events/${slug}/${createSlug(defaultCol.title)}`);
            } else {
                navigate(`/events/${slug}`);
            }
        }

        setIsDeleteCollectionModalOpen(false);
        const deletedCollectionId = targetCollectionId;
        setTargetCollectionId(null);

        // Call API
        try {
            await collectionsApi.delete(event.id, deletedCollectionId);
            success('Collection deleted successfully');
        } catch (error) {
            console.error('Failed to delete collection:', error);
            toastError('Failed to delete collection from server');
            // Revert on failure
            setEvent(prev => {
                if (!prev) return null;
                return {
                    ...prev,
                    collections: originalCollections,
                    ...originalStats
                };
            });
            if (dbEventIndex !== -1) {
                SHARED_EVENTS[dbEventIndex].collections = originalCollections;
                SHARED_EVENTS[dbEventIndex].totalPhotos = originalStats.totalPhotos;
                SHARED_EVENTS[dbEventIndex].totalVideos = originalStats.totalVideos;
                SHARED_EVENTS[dbEventIndex].totalSizeBytes = originalStats.totalSizeBytes;
                saveEventsToStorage();
            }
        }
    };

    const handleUploadClick = () => {
        if (fileInputRef.current) {
            fileInputRef.current.click();
        }
    };

    const handlePublishEvent = async () => {
        if (!event) return;
        const currentCollections = [...event.collections]; // Preserve current collection state
        try {
            await publishEvent(event.id);
            // Update local state while preserving collection items
            setEvent(prev => {
                if (!prev) return null;
                return {
                    ...prev,
                    status: 'Published',
                    // Merge preserved items into updated collections
                    collections: prev.collections.map(c => {
                        const preserved = currentCollections.find(p => p.id === c.id);
                        return preserved ? { ...c, items: preserved.items } : c;
                    })
                };
            });
            // Also update SHARED_EVENTS for backwards compatibility with collections
            const dbEventIndex = SHARED_EVENTS.findIndex(e => e.id === event.id);
            if (dbEventIndex !== -1) {
                SHARED_EVENTS[dbEventIndex].status = 'Published';
                saveEventsToStorage();
            }
        } catch (error) {
            console.error('Failed to publish event:', error);
            // useEvents already handles toast for its own actions
        }
    };

    const handleUnpublishEvent = () => {
        setIsUnpublishModalOpen(true);
    };

    const confirmUnpublish = async () => {
        if (!event) return;
        const currentCollections = [...event.collections]; // Preserve current collection state
        try {
            await unpublishEvent(event.id);
            // Update local state while preserving collection items
            setEvent(prev => {
                if (!prev) return null;
                return {
                    ...prev,
                    status: 'Draft',
                    // Merge preserved items into updated collections
                    collections: prev.collections.map(c => {
                        const preserved = currentCollections.find(p => p.id === c.id);
                        return preserved ? { ...c, items: preserved.items } : c;
                    })
                };
            });
            // Also update SHARED_EVENTS for backwards compatibility with collections
            const dbEventIndex = SHARED_EVENTS.findIndex(e => e.id === event.id);
            if (dbEventIndex !== -1) {
                SHARED_EVENTS[dbEventIndex].status = 'Draft';
                saveEventsToStorage();
            }
            setIsUnpublishModalOpen(false);
        } catch (error) {
            console.error('Failed to unpublish event:', error);
            // useEvents already handles toast
        }
    };

    const handleCoverClick = () => {
        coverInputRef.current?.click();
    };

    const handleCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !event) return;

        setIsUpdatingCover(true);
        try {
            const result = await uploadAsset({
                filename: file.name,
                content_type: file.type,
                asset_type: 'generic',
                event_id: event.id
            }, file);

            await eventsApi.update(event.id, { cover_url: result.asset_url });
            setEvent(prev => prev ? ({ ...prev, coverUrl: result.asset_url }) : null);
            success('Event cover updated');
        } catch (err) {
            console.error("Failed to update cover", err);
            toastError('Failed to update event cover');
        } finally {
            setIsUpdatingCover(false);
            if (coverInputRef.current) coverInputRef.current.value = '';
        }
    };

    const processFiles = async (files: FileList | File[]) => {
        if (!files || files.length === 0 || !event || !activeCollectionId) return;

        const newFiles = Array.from(files);
        setIsUploading(true);
        setUploadProgress({ current: 0, total: newFiles.length });

        let batchPhotos = 0;
        let batchVideos = 0;
        let batchSize = 0;
        let successCount = 0;
        const dbEventIndex = SHARED_EVENTS.findIndex(e => e.id === event.id);

        // Concurrent upload with concurrency limit
        const CONCURRENCY_LIMIT = 3;
        
        const uploadSingleFile = async (file: File): Promise<{ success: boolean; file: File; result?: any }> => {
            try {
                const isVideo = file.type.startsWith('video');
                const result = await uploadEventMedia(event.id, activeCollectionId, file);

                // Trigger face recognition processing (fire and forget)
                mediaApi.confirmUpload(result.media_id, event.id).catch(err =>
                    console.error("Failed to trigger face processing", err)
                );

                const newItem: SharedMediaItem = {
                    id: result.media_id,
                    type: isVideo ? 'video' : 'photo',
                    url: result.media_url,
                    thumbnailUrl: result.thumbnail_url || result.media_url,
                    name: file.name,
                    sizeBytes: file.size,
                    dateAdded: new Date().toLocaleDateString(),
                    processing_status: 'pending'
                };

                const currentBatchPhotos = isVideo ? 0 : 1;
                const currentBatchVideos = isVideo ? 1 : 0;
                const currentBatchSize = file.size;

                // Update UI immediately for each item
                setEvent(prev => {
                    if (!prev) return null;
                    return {
                        ...prev,
                        totalPhotos: prev.totalPhotos + currentBatchPhotos,
                        totalVideos: prev.totalVideos + currentBatchVideos,
                        totalSizeBytes: prev.totalSizeBytes + currentBatchSize,
                        collections: prev.collections.map(c => {
                            // Update active collection AND 'All Photos' (default) collection
                            const isTarget = c.id === activeCollectionId;
                            const isAllPhotos = c.isDefault || c.title === 'All Photos'; // Heuristic for All Photos

                            if (isTarget || isAllPhotos) {
                                // Add item to beginning
                                return {
                                    ...c,
                                    items: [newItem, ...c.items],
                                    photoCount: c.photoCount + currentBatchPhotos,
                                    videoCount: c.videoCount + currentBatchVideos,
                                    thumbnailUrl: (!c.thumbnailUrl && !isVideo) ? newItem.url : c.thumbnailUrl
                                };
                            }
                            return c;
                        })
                    };
                });

                // Sync with SHARED_EVENTS for consistency
                if (dbEventIndex !== -1) {
                    const ev = SHARED_EVENTS[dbEventIndex];
                    ev.totalPhotos += currentBatchPhotos;
                    ev.totalVideos += currentBatchVideos;
                    ev.totalSizeBytes += currentBatchSize;

                    const col = ev.collections.find(c => c.id === activeCollectionId);
                    if (col) {
                        col.items = [newItem, ...col.items];
                        col.photoCount += currentBatchPhotos;
                        col.videoCount += currentBatchVideos;
                    }
                }

                return { 
                    success: true, 
                    file, 
                    result: { currentBatchPhotos, currentBatchVideos, currentBatchSize } 
                };
            } catch (error) {
                console.error("Failed to upload", file.name, error);
                return { success: false, file };
            }
        };

        // Process files in concurrent batches
        for (let i = 0; i < newFiles.length; i += CONCURRENCY_LIMIT) {
            const batch = newFiles.slice(i, i + CONCURRENCY_LIMIT);
            const results = await Promise.allSettled(batch.map(uploadSingleFile));

            for (const result of results) {
                if (result.status === 'fulfilled' && result.value.success) {
                    successCount++;
                    batchPhotos += result.value.result?.currentBatchPhotos || 0;
                    batchVideos += result.value.result?.currentBatchVideos || 0;
                    batchSize += result.value.result?.currentBatchSize || 0;
                } else if (result.status === 'fulfilled' && !result.value.success) {
                    toastError(`Failed to upload ${result.value.file.name}`);
                } else if (result.status === 'rejected') {
                    console.error('Upload batch error:', result.reason);
                }
            }
            
            // Update progress after each batch
            setUploadProgress({ current: Math.min(i + CONCURRENCY_LIMIT, newFiles.length), total: newFiles.length });
        }

        setIsUploading(false);
        if (successCount > 0) {
            saveEventsToStorage();
            success(`Successfully uploaded ${successCount} ${successCount === 1 ? 'item' : 'items'}`);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            processFiles(e.target.files);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files) {
            processFiles(e.dataTransfer.files);
        }
    };

    const toggleMediaSelection = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setSelectedMediaIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleSelectAll = () => {
        const activeCollection = event?.collections.find(c => c.id === activeCollectionId);
        if (!activeCollection) return;

        if (selectedMediaIds.size === activeCollection.items.length) {
            setSelectedMediaIds(new Set());
        } else {
            setSelectedMediaIds(new Set(activeCollection.items.map(i => i.id)));
        }
    };

    const handleDownloadMedia = (item: SharedMediaItem, e?: React.MouseEvent) => {
        e?.stopPropagation();
        downloadMediaWithBranding(item, activeBranding);
    };

    const handleHeaderDownload = async () => {
        const currentCollection = event?.collections.find(c => c.id === activeCollectionId);
        if (!currentCollection) return;

        const itemsToDownload = selectedMediaIds.size > 0
            ? currentCollection.items.filter(i => selectedMediaIds.has(i.id))
            : currentCollection.items;

        if (itemsToDownload.length === 0) return;

        success(`Preparing ${itemsToDownload.length} items for download...`);

        // Process downloads sequentially with a small delay to prevent browser throttling
        // All downloads now go through downloadMediaWithBranding which handles both branded and unbranded photos + videos
        itemsToDownload.forEach((item, index) => {
            setTimeout(() => {
                handleDownloadMedia(item);
            }, index * 800);
        });
    };

    const confirmDeleteMedia = (item: SharedMediaItem, e?: React.MouseEvent) => {
        e?.stopPropagation();
        setMediaToDelete(item);
    };

    const handlePreview = (item: SharedMediaItem) => {
        const cSlug = collectionSlug || createSlug(activeCollection?.title || 'default-collection');
        navigate(`/events/${slug}/${cSlug}/view/${item.id}`);
    };

    const handleDeleteMedia = async () => {
        if (!mediaToDelete || !event || !activeCollectionId) return;

        const originalEvent = JSON.parse(JSON.stringify(event));
        const itemSize = mediaToDelete.sizeBytes;
        const isVideo = mediaToDelete.type === 'video';

        const dbEventIndex = SHARED_EVENTS.findIndex(e => e.id === event.id);
        if (dbEventIndex !== -1) {
            const ev = SHARED_EVENTS[dbEventIndex];
            ev.totalSizeBytes = Math.max(0, ev.totalSizeBytes - itemSize);
            if (isVideo) ev.totalVideos = Math.max(0, ev.totalVideos - 1);
            else ev.totalPhotos = Math.max(0, ev.totalPhotos - 1);

            const colIndex = ev.collections.findIndex(c => c.id === activeCollectionId);
            if (colIndex !== -1) {
                const col = ev.collections[colIndex];
                col.items = col.items.filter(i => i.id !== mediaToDelete.id);
                if (isVideo) col.videoCount = Math.max(0, col.videoCount - 1);
                else col.photoCount = Math.max(0, col.photoCount - 1);
                if (col.thumbnailUrl === mediaToDelete.url) {
                    const nextPhoto = col.items.find(i => i.type === 'photo');
                    col.thumbnailUrl = nextPhoto ? nextPhoto.url : undefined;
                }
            }
            saveEventsToStorage();
        }

        setEvent(prev => {
            if (!prev) return null;
            const currentCollection = prev.collections.find(c => c.id === activeCollectionId);
            if (!currentCollection) return prev;
            const newItems = currentCollection.items.filter(i => i.id !== mediaToDelete.id);
            const newPhotoCount = isVideo ? currentCollection.photoCount : Math.max(0, currentCollection.photoCount - 1);
            const newVideoCount = isVideo ? Math.max(0, currentCollection.videoCount - 1) : currentCollection.videoCount;
            let newThumbnail = currentCollection.thumbnailUrl;
            if (currentCollection.thumbnailUrl === mediaToDelete.url) {
                const nextPhoto = newItems.find(i => i.type === 'photo');
                newThumbnail = nextPhoto ? nextPhoto.url : undefined;
            }
            return {
                ...prev,
                totalPhotos: isVideo ? prev.totalPhotos : Math.max(0, prev.totalPhotos - 1),
                totalVideos: isVideo ? Math.max(0, prev.totalVideos - 1) : prev.totalVideos,
                totalSizeBytes: Math.max(0, prev.totalSizeBytes - itemSize),
                collections: prev.collections.map(c => {
                    if (c.id === activeCollectionId) {
                        return {
                            ...c,
                            items: newItems,
                            photoCount: newPhotoCount,
                            videoCount: newVideoCount,
                            thumbnailUrl: newThumbnail
                        };
                    }
                    return c;
                })
            };
        });

        if (selectedMediaIds.has(mediaToDelete.id)) {
            setSelectedMediaIds(prev => {
                const next = new Set(prev);
                next.delete(mediaToDelete.id);
                return next;
            });
        }

        const deletedId = mediaToDelete.id;
        setMediaToDelete(null);

        try {
            await mediaApi.delete(deletedId);
            success('Media deleted successfully');
        } catch (error) {
            console.error('Failed to delete media:', error);
            toastError('Failed to delete media from server');
            setEvent(originalEvent);
            if (dbEventIndex !== -1) {
                SHARED_EVENTS[dbEventIndex] = JSON.parse(JSON.stringify(originalEvent));
                saveEventsToStorage();
            }
        }
    };

    const handleBulkDelete = async () => {
        if (!event || !activeCollectionId || selectedMediaIds.size === 0) return;

        const originalEvent = JSON.parse(JSON.stringify(event));
        const currentCollection = event.collections.find(c => c.id === activeCollectionId);
        if (!currentCollection) return;

        let photosRemoved = 0; let videosRemoved = 0;
        let sizeRemoved = 0;

        const itemsToRemove = currentCollection.items.filter(i => selectedMediaIds.has(i.id));
        itemsToRemove.forEach(item => {
            if (item.type === 'video') videosRemoved++;
            else photosRemoved++;
            sizeRemoved += item.sizeBytes;
        });

        const dbEventIndex = SHARED_EVENTS.findIndex(e => e.id === event.id);
        if (dbEventIndex !== -1) {
            const ev = SHARED_EVENTS[dbEventIndex];
            ev.totalPhotos = Math.max(0, ev.totalPhotos - photosRemoved);
            ev.totalVideos = Math.max(0, ev.totalVideos - videosRemoved);
            ev.totalSizeBytes = Math.max(0, ev.totalSizeBytes - sizeRemoved);
            const colIndex = ev.collections.findIndex(c => c.id === activeCollectionId);
            if (colIndex !== -1) {
                const col = ev.collections[colIndex];
                col.items = col.items.filter(i => !selectedMediaIds.has(i.id));
                col.photoCount = Math.max(0, col.photoCount - photosRemoved);
                col.videoCount = Math.max(0, col.videoCount - videosRemoved);
                if (itemsToRemove.some(i => i.url === col.thumbnailUrl)) {
                    const nextPhoto = col.items.find(i => i.type === 'photo');
                    col.thumbnailUrl = nextPhoto ? nextPhoto.url : undefined;
                }
            }
            saveEventsToStorage();
        }

        setEvent(prev => {
            if (!prev) return null;
            const curCol = prev.collections.find(c => c.id === activeCollectionId);
            if (!curCol) return prev;
            const remainingItems = curCol.items.filter(i => !selectedMediaIds.has(i.id));
            let newThumbnail = curCol.thumbnailUrl;
            if (itemsToRemove.some(i => i.url === curCol.thumbnailUrl)) {
                const nextPhoto = remainingItems.find(i => i.type === 'photo');
                newThumbnail = nextPhoto ? nextPhoto.url : undefined;
            }
            return {
                ...prev,
                totalPhotos: Math.max(0, prev.totalPhotos - photosRemoved),
                totalVideos: Math.max(0, prev.totalVideos - videosRemoved),
                totalSizeBytes: Math.max(0, prev.totalSizeBytes - sizeRemoved),
                collections: prev.collections.map(c => {
                    if (c.id === activeCollectionId) {
                        return {
                            ...c,
                            items: remainingItems,
                            photoCount: Math.max(0, c.photoCount - photosRemoved),
                            videoCount: Math.max(0, c.videoCount - videosRemoved),
                            thumbnailUrl: newThumbnail
                        };
                    }
                    return c;
                })
            };
        });

        const deletedIds = Array.from(selectedMediaIds) as string[];
        setSelectedMediaIds(new Set());
        setIsBulkDeleteModalOpen(false);

        try {
            await mediaApi.bulkDelete(event.id, deletedIds);
            success(`${deletedIds.length} items deleted successfully`);
        } catch (error) {
            console.error('Failed bulk delete:', error);
            toastError('Failed to delete items from server');
            setEvent(originalEvent);
            if (dbEventIndex !== -1) {
                SHARED_EVENTS[dbEventIndex] = JSON.parse(JSON.stringify(originalEvent));
                saveEventsToStorage();
            }
        }
    };

    const handleMoveMedia = async (targetId?: string) => {
        const destinationId = targetId || selectedDestinationId;
        if (!event || !activeCollectionId || !destinationId || destinationId === activeCollectionId || selectedMediaIds.size === 0) return;

        const originalEvent = JSON.parse(JSON.stringify(event));
        const sourceCollection = event.collections.find(c => c.id === activeCollectionId);
        let targetCollection = event.collections.find(c => c.id === destinationId);

        // Support creating new collection if destinationId is 'NEW'
        if (destinationId === 'NEW') {
            const newTitle = newMoveCollectionName.trim() || 'New Collection';
            try {
                const newColResponse = await collectionsApi.create(event.id, { title: newTitle });
                const newCol: SharedCollection = {
                    id: newColResponse.id,
                    title: newColResponse.title,
                    photoCount: 0,
                    videoCount: 0,
                    items: []
                };
                const dbEventIndex = SHARED_EVENTS.findIndex(e => e.id === event.id);
                if (dbEventIndex !== -1) {
                    SHARED_EVENTS[dbEventIndex].collections.push(newCol);
                }
                targetCollection = newCol;
            } catch (error) {
                console.error('Failed to create move-to collection:', error);
                toastError('Failed to create new collection');
                return;
            }
        }

        if (!sourceCollection || !targetCollection) return;

        const itemsToMove = sourceCollection.items.filter(i => selectedMediaIds.has(i.id));
        if (itemsToMove.length === 0) return;

        const movedPhotos = itemsToMove.filter(i => i.type === 'photo').length;
        const movedVideos = itemsToMove.filter(i => i.type === 'video').length;

        const dbEventIndex = SHARED_EVENTS.findIndex(e => e.id === event.id);
        if (dbEventIndex !== -1) {
            const ev = SHARED_EVENTS[dbEventIndex];
            const srcCol = ev.collections.find(c => c.id === activeCollectionId);
            if (srcCol) {
                srcCol.items = srcCol.items.filter(i => !selectedMediaIds.has(i.id));
                srcCol.photoCount = Math.max(0, srcCol.photoCount - movedPhotos);
                srcCol.videoCount = Math.max(0, srcCol.videoCount - movedVideos);
                if (itemsToMove.some(i => i.url === srcCol.thumbnailUrl)) {
                    const nextPhoto = srcCol.items.find(i => i.type === 'photo');
                    srcCol.thumbnailUrl = nextPhoto ? nextPhoto.url : undefined;
                }
            }
            const tgtCol = ev.collections.find(c => c.id === targetCollection?.id);
            if (tgtCol) {
                tgtCol.items = [...itemsToMove, ...tgtCol.items];
                tgtCol.photoCount += movedPhotos;
                tgtCol.videoCount += movedVideos;
                if (!tgtCol.thumbnailUrl && itemsToMove.some(i => i.type === 'photo')) {
                    tgtCol.thumbnailUrl = itemsToMove.find(i => i.type === 'photo')?.url;
                }
            }
            saveEventsToStorage();
            setEvent({ ...ev });
        }

        const movedIds = Array.from(selectedMediaIds) as string[];
        const sourceId = activeCollectionId;
        const targetIdFinal = targetCollection.id;

        setSelectedMediaIds(new Set());
        setIsMoveModalOpen(false);
        setSelectedDestinationId(null);
        setIsCreatingInMove(false);
        setNewMoveCollectionName('');

        try {
            await collectionsApi.moveItems(event.id, sourceId, targetIdFinal, movedIds);
            success(`${movedIds.length} items moved to ${targetCollection.title}`);
        } catch (error) {
            console.error('Failed to move items:', error);
            toastError('Failed to move items on server');
            setEvent(originalEvent);
            if (dbEventIndex !== -1) {
                SHARED_EVENTS[dbEventIndex] = JSON.parse(JSON.stringify(originalEvent));
                saveEventsToStorage();
            }
        }
    };

    const moveModalDestinations = useMemo(() => {
        if (!event) return [];
        return event.collections
            .filter(c => c.id !== activeCollectionId)
            .filter(c => c.title.toLowerCase().includes(moveSearchQuery.toLowerCase()));
    }, [event, activeCollectionId, moveSearchQuery]);

    if (!event) return null;

    const hasMediaInTarget = targetCollection ? targetCollection.items.length > 0 : false;
    const allSelected = activeCollection && activeCollection.items.length > 0 && selectedMediaIds.size === activeCollection.items.length;

    return (
        <div className="flex h-screen bg-slate-50/50 font-sans overflow-hidden relative selection:bg-purple-100 selection:text-purple-900">
             <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-50 via-white to-blue-50" />
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-purple-100/40 rounded-full blur-3xl opacity-60 mix-blend-multiply filter animate-blob" />
                <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-100/40 rounded-full blur-3xl opacity-60 mix-blend-multiply filter animate-blob animation-delay-2000" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-purple-200/40 rounded-full blur-3xl opacity-60 mix-blend-multiply filter animate-blob animation-delay-4000" />
                <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
            </div>

            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                multiple
                accept="image/*,video/*"
                className="hidden"
            />

            <Sidebar />

            <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent relative pb-16 md:pb-0 z-10 font-medium text-slate-600">
                <header className="h-20 bg-white/70 backdrop-blur-3xl border-b border-slate-200/50 flex items-center justify-between px-4 sm:px-8 flex-shrink-0 z-20 shadow-sm sticky top-0 transition-all duration-300">
                    <div className="flex items-center gap-3 md:gap-5 overflow-hidden">
                        <button
                            onClick={() => navigate('/my-events')}
                            className="w-10 h-10 flex items-center justify-center rounded-2xl bg-white border border-slate-200/60 shadow-sm hover:scale-105 active:scale-95 transition-all text-slate-500 hover:text-slate-900 group"
                        >
                            <ArrowLeft size={18} className="group-hover:-translate-x-0.5 transition-transform" />
                        </button>

                        <div className="flex flex-col overflow-hidden max-w-[200px] md:max-w-md">
                            <h1 className="text-sm md:text-xl font-black text-slate-900 truncate tracking-tight">{event.title}</h1>
                            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">
                                <span>{event.date}</span>
                                <span className="w-1 h-1 rounded-full bg-slate-300" />
                                <span className={cn(
                                    "flex items-center gap-1",
                                    event.status === 'Published' ? "text-emerald-600" : "text-amber-600"
                                )}>
                                    <span className={cn("w-1.5 h-1.5 rounded-full animate-pulse", event.status === 'Published' ? "bg-emerald-500" : "bg-amber-500")} />
                                    {event.status}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 md:gap-3">
                        <div className="relative hidden xl:block group">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" size={16} />
                            <input
                                type="text"
                                placeholder="Search media..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-4 focus:ring-indigo-50/50 focus:border-indigo-200 w-64 shadow-sm transition-all"
                            />
                        </div>

                        <button
                            className="md:hidden p-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                            onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
                        >
                            <FolderOpen size={18} />
                        </button>

                        <div className="flex items-center gap-2">
                             {/* Actions Group */}
                             <div className="flex items-center bg-white border border-slate-200 p-1 rounded-xl shadow-sm gap-1">
                                {event.status === 'Draft' ? (
                                    <Button onClick={handlePublishEvent} className="h-9 px-4 text-[10px] font-black uppercase tracking-wider bg-emerald-500 hover:bg-emerald-600 text-white border-transparent gap-2 rounded-lg shadow-md hover:shadow-lg shadow-emerald-200 transition-all">
                                        <Eye size={14} /> <span className="hidden md:inline">Publish</span>
                                    </Button>
                                ) : (
                                    <Button onClick={handleUnpublishEvent} className="h-9 px-4 text-[10px] font-black uppercase tracking-wider bg-slate-50 text-slate-600 hover:text-slate-900 border-transparent hover:bg-slate-100 gap-2 rounded-lg transition-all">
                                        <EyeOff size={14} /> <span className="hidden md:inline">Unpublish</span>
                                    </Button>
                                )}

                                <div className="w-px h-6 bg-slate-100 mx-1" />

                                <Button
                                    onClick={() => { setIsCreatingInMove(false); setIsMoveModalOpen(true); }}
                                    disabled={selectedMediaIds.size === 0}
                                    className="h-9 w-9 p-0 md:w-auto md:px-3 lg:px-4 text-[10px] font-black uppercase tracking-wider gap-2 bg-transparent text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 border-transparent rounded-lg transition-all disabled:opacity-30"
                                    title="Move"
                                >
                                    <Move size={14} />
                                    <span className="hidden md:inline">Move</span>
                                    {selectedMediaIds.size > 0 && <span className="bg-indigo-600 text-white text-[9px] px-1.5 py-0.5 rounded ml-1">{selectedMediaIds.size}</span>}
                                </Button>

                                <Button onClick={() => navigate(`/share-event/${event.id}`)} className="h-9 w-9 p-0 md:w-auto md:px-3 lg:px-4 text-[10px] font-black uppercase tracking-wider gap-2 bg-transparent text-slate-500 hover:bg-fuchsia-50 hover:text-fuchsia-600 border-transparent rounded-lg transition-all" title="Share">
                                    <Share2 size={14} /> <span className="hidden md:inline">Share</span>
                                </Button>
                             </div>

                             <div className="flex items-center gap-2 ml-2">
                                <Button onClick={handleUploadClick} className="h-10 px-5 text-[10px] font-black uppercase tracking-wider gap-2 bg-white text-indigo-600 border-2 border-indigo-100 hover:border-indigo-200 hover:bg-indigo-50 shadow-sm hover:shadow-md rounded-xl transition-all" title="Upload">
                                    <Upload size={14} strokeWidth={3} /> <span className="hidden md:inline">Upload</span>
                                </Button>
                                
                                <Button onClick={handleHeaderDownload} className="h-10 px-5 text-[10px] font-black uppercase tracking-wider bg-slate-900 hover:bg-slate-800 text-white border-transparent gap-2 shadow-lg shadow-slate-200 rounded-xl transition-all hover:-translate-y-0.5" title="Download">
                                    <Download size={14} strokeWidth={3} /> <span className="hidden md:inline">{selectedMediaIds.size > 0 ? `Download (${selectedMediaIds.size})` : 'Download All'}</span>
                                </Button>
                             </div>

                            {selectedMediaIds.size > 0 && (
                                <div className="ml-2 animate-in zoom-in-50 duration-200">
                                    <Button onClick={() => setIsBulkDeleteModalOpen(true)} className="h-10 w-10 p-0 bg-red-50 hover:bg-red-100 text-red-500 border border-red-100 rounded-xl transition-all shadow-sm" title="Delete Selected">
                                        <Trash2 size={16} />
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                <div className="flex flex-1 overflow-hidden relative">
                    <aside className={cn(
                        "w-72 bg-white/50 backdrop-blur-xl border-r border-white/40 flex flex-col h-full flex-shrink-0 z-30 transition-all duration-300 absolute md:relative top-0 bottom-0 left-0 shadow-[4px_0_24px_-12px_rgba(0,0,0,0.05)]",
                        isMobileSidebarOpen ? "translate-x-0 shadow-2xl bg-white" : "-translate-x-full md:translate-x-0"
                    )}>
                        <div className="md:hidden absolute top-2 right-2 z-10">
                            <button onClick={() => setIsMobileSidebarOpen(false)} className="p-2 bg-slate-100 rounded-full text-slate-500">
                                <X size={16} />
                            </button>
                        </div>
                        
                        <div className="p-6 pb-2">
                             <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4 px-1">Overview</div>
                            <input
                                type="file"
                                ref={coverInputRef}
                                onChange={handleCoverChange}
                                className="hidden"
                                accept="image/*"
                            />
                            <div
                                onClick={handleCoverClick}
                                className="aspect-[4/3] w-full rounded-2xl overflow-hidden relative shadow-lg shadow-slate-200/50 border border-white mb-6 cursor-pointer group hover:shadow-xl transition-all duration-300 bg-white"
                            >
                                {event.coverUrl ? (
                                    <img src={event.coverUrl} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt="Event Cover" />
                                ) : (
                                    <div className="w-full h-full bg-slate-50 flex flex-col items-center justify-center text-slate-300">
                                        <ImageIcon size={32} strokeWidth={1} />
                                        <span className="text-[9px] font-black mt-3 uppercase tracking-widest opacity-60">No Cover Image</span>
                                    </div>
                                )}
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-all duration-300 flex flex-col items-center justify-center text-white gap-2 backdrop-blur-[2px]">
                                    <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/50">
                                        <Camera size={18} />
                                    </div>
                                    <span className="text-[9px] font-black uppercase tracking-widest">Change Cover</span>
                                </div>
                                {isUpdatingCover && (
                                    <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-10">
                                        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                                    </div>
                                )}
                            </div>
                            
                            <div className="flex items-center justify-center gap-4 bg-white/60 p-4 rounded-2xl border border-white mb-6 shadow-sm">
                                <div className="flex flex-col items-center flex-1">
                                    <span className="text-xl font-black text-slate-800 leading-none tracking-tight">{effectiveTotalPhotos}</span>
                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1.5">Photos</span>
                                </div>
                                <div className="w-px h-8 bg-slate-200/60" />
                                <div className="flex flex-col items-center flex-1">
                                    <span className="text-xl font-black text-slate-800 leading-none tracking-tight">{effectiveTotalVideos}</span>
                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1.5">Videos</span>
                                </div>
                            </div>
                        </div>

                        <div className="px-6 pb-4">
                            <div className="flex items-center justify-between mb-3 px-1">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Collections</span>
                                <button onClick={() => setIsAddCollectionModalOpen(true)} className="p-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors">
                                    <Plus size={12} strokeWidth={3} />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto px-4 pb-6 custom-scrollbar">
                            <div className="space-y-1">
                                {event.collections.map(collection => {
                                    const isAllPhotosCollection = collection.isDefault || collection.title.toLowerCase() === 'all photos';
                                    const itemCount = isAllPhotosCollection
                                        ? (effectiveTotalPhotos + effectiveTotalVideos)
                                        : Math.max(collection.photoCount + collection.videoCount, collection.items.length);

                                    return (
                                    <div 
                                        key={collection.id} 
                                        role="button" 
                                        tabIndex={0} 
                                        onClick={() => navigateToCollection(collection)} 
                                        className={cn(
                                            "w-full flex items-center p-3 rounded-xl transition-all group relative cursor-pointer border mb-2", 
                                            activeCollectionId === collection.id 
                                                ? "bg-white border-blue-100 shadow-md shadow-blue-100/50 z-10" 
                                                : "bg-transparent border-transparent hover:bg-white/60 hover:border-white/60"
                                        )}
                                    >
                                        <div className={cn(
                                            "w-10 h-10 rounded-lg flex-shrink-0 overflow-hidden border mr-3 flex items-center justify-center transition-all shadow-sm", 
                                            activeCollectionId === collection.id 
                                                ? "border-blue-100 bg-blue-50" 
                                                : "border-transparent bg-white shadow-none group-hover:shadow-sm"
                                        )}>
                                            {collection.thumbnailUrl ? (
                                                <img src={collection.thumbnailUrl} className="w-full h-full object-cover" alt="" />
                                            ) : (
                                                <FolderOpen size={18} className={cn("transition-colors", activeCollectionId === collection.id ? "text-blue-500" : "text-slate-300 group-hover:text-slate-400")} />
                                            )}
                                        </div>
                                        <div className="flex-1 text-left min-w-0">
                                            <h4 className={cn("text-xs font-bold truncate transition-colors", activeCollectionId === collection.id ? "text-slate-900" : "text-slate-600")}>{collection.title}</h4>
                                            <p className={cn("text-[9px] mt-0.5 font-bold uppercase tracking-wider transition-colors", activeCollectionId === collection.id ? "text-blue-500" : "text-slate-400")}>{itemCount} Items</p>
                                        </div>
                                        
                                        <div className={cn("absolute right-2 top-1/2 -translate-y-1/2 flex items-center bg-white shadow-lg shadow-slate-200/50 border border-slate-100 rounded-lg opacity-0 group-hover:opacity-100 transition-all z-20 scale-90 group-hover:scale-100", activeCollectionId === collection.id && "bg-white")}>
                                            <button onClick={(e) => initiateEdit(collection, e)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors" title="Rename"><Pencil size={12} /></button>
                                            {!collection.isDefault && (
                                                <button onClick={(e) => initiateDelete(collection, e)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors" title="Delete"><Trash2 size={12} /></button>
                                            )}
                                        </div>
                                    </div>
                                )})}
                            </div>
                        </div>
                    </aside>

                    {isMobileSidebarOpen && <div className="md:hidden absolute inset-0 bg-black/50 z-20 backdrop-blur-sm" onClick={() => setIsMobileSidebarOpen(false)} />}

                    <main
                        className="flex-1 flex flex-col h-full overflow-hidden bg-transparent w-full relative"
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                    >
                        {/* Drag and Drop Overlay */}
                        {isDragging && (
                            <div className="absolute inset-0 z-50 bg-indigo-500/20 backdrop-blur-sm border-4 border-dashed border-indigo-400 m-4 rounded-[2rem] flex flex-col items-center justify-center p-8 pointer-events-none animate-in fade-in duration-300">
                                <div className="bg-white/90 backdrop-blur-xl p-12 rounded-[2.5rem] shadow-2xl flex flex-col items-center gap-6 border border-white/50 ring-4 ring-indigo-500/10">
                                    <div className="w-24 h-24 bg-indigo-50 rounded-full flex items-center justify-center text-indigo-600 animate-bounce shadow-inner">
                                        <Upload size={48} strokeWidth={2.5} />
                                    </div>
                                    <div className="text-center">
                                        <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Drop files here</h3>
                                        <p className="text-sm text-slate-500 font-medium mt-2">
                                            Adding to <span className="font-bold text-indigo-600">"{activeCollection?.title}"</span>
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Media Header with Enhanced Filtering */}
                        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/20 bg-white/30 backdrop-blur-sm gap-4 transition-all duration-300">
                            <div className="flex items-center gap-6">
                                <div className="flex items-baseline gap-3">
                                    <h2 className="text-base md:text-lg font-black text-slate-800 whitespace-nowrap tracking-tight">Media Library</h2>
                                    <button onClick={handleSelectAll} className="text-[10px] font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-2 py-1 rounded transition-all">
                                        {allSelected ? 'Deselect All' : 'Select All'}
                                    </button>
                                </div>

                                {/* TYPE FILTER TOGGLE */}
                                <div className="flex items-center bg-slate-200/50 p-1 rounded-xl shadow-inner border border-white/10">
                                    <button
                                        onClick={() => setMediaTypeFilter('all')}
                                        className={cn(
                                            "flex items-center justify-center px-4 py-1.5 rounded-lg text-[10px] font-black transition-all gap-1.5 uppercase tracking-wider",
                                            mediaTypeFilter === 'all' ? "bg-white text-slate-900 shadow-sm scale-100" : "text-slate-500 hover:text-slate-700 hover:bg-white/40 scale-95"
                                        )}
                                    >
                                        All
                                    </button>
                                    <button
                                        onClick={() => setMediaTypeFilter('photo')}
                                        className={cn(
                                            "flex items-center justify-center px-4 py-1.5 rounded-lg text-[10px] font-black transition-all gap-1.5 uppercase tracking-wider",
                                            mediaTypeFilter === 'photo' ? "bg-white text-slate-900 shadow-sm scale-100" : "text-slate-500 hover:text-slate-700 hover:bg-white/40 scale-95"
                                        )}
                                    >
                                        <ImageIcon size={12} strokeWidth={2.5} />
                                        <span className="hidden lg:inline">Photos</span>
                                    </button>
                                    <button
                                        onClick={() => setMediaTypeFilter('video')}
                                        className={cn(
                                            "flex items-center justify-center px-4 py-1.5 rounded-lg text-[10px] font-black transition-all gap-1.5 uppercase tracking-wider",
                                            mediaTypeFilter === 'video' ? "bg-white text-slate-900 shadow-sm scale-100" : "text-slate-500 hover:text-slate-700 hover:bg-white/40 scale-95"
                                        )}
                                    >
                                        <Film size={12} strokeWidth={2.5} />
                                        <span className="hidden lg:inline">Videos</span>
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 bg-slate-200/50 p-1 rounded-xl self-end sm:self-auto shadow-inner border border-white/10">
                                <button
                                    onClick={() => setViewMode('grid')}
                                    className={cn(
                                        "flex items-center px-3 py-1.5 rounded-lg text-[10px] font-black transition-all gap-2 uppercase tracking-wider",
                                        viewMode === 'grid' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-white/40"
                                    )}
                                >
                                    <Grid size={14} strokeWidth={2.5} />
                                    <span className="hidden sm:inline">Grid</span>
                                </button>
                                <button
                                    onClick={() => setViewMode('face')}
                                    className={cn(
                                        "flex items-center px-3 py-1.5 rounded-lg text-[10px] font-black transition-all gap-2 uppercase tracking-wider",
                                        viewMode === 'face' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-white/40"
                                    )}
                                >
                                    <Users size={14} strokeWidth={2.5} />
                                    <span className="hidden sm:inline">Faces</span>
                                </button>

                                <div className="h-6 w-px bg-slate-300/50 mx-1 md:mx-2 hidden sm:block"></div>

                                <div className="relative hidden sm:block group">
                                    <ArrowUpDown size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none group-hover:text-indigo-500 transition-colors" />
                                    <select
                                        value={sortOrder}
                                        onChange={(e) => setSortOrder(e.target.value as any)}
                                        className="pl-8 pr-8 py-1.5 bg-transparent border-none rounded-lg text-[10px] font-black text-slate-600 focus:outline-none focus:ring-0 uppercase tracking-wider cursor-pointer hover:bg-white/40 transition-colors h-full appearance-none w-full"
                                    >
                                        <option value="newest">Newest First</option>
                                        <option value="oldest">Oldest First</option>
                                        <option value="az">Name (A-Z)</option>
                                        <option value="za">Name (Z-A)</option>
                                    </select>
                                </div>
                            </div>
                        </div>


                        {/* Upload Progress Bar */}
                        {isUploading && (
                            <div className="px-6 py-4 bg-indigo-50/80 backdrop-blur-sm border-b border-indigo-100 animate-in fade-in slide-in-from-top-2">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-3">
                                        <div className="w-5 h-5 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                                        <span className="text-[10px] font-black text-indigo-700 uppercase tracking-widest">
                                            Uploading {uploadProgress.current} of {uploadProgress.total} items...
                                        </span>
                                    </div>
                                    <span className="text-[10px] font-black text-indigo-600">
                                        {Math.round((uploadProgress.current / uploadProgress.total) * 100)}%
                                    </span>
                                </div>
                                <div className="w-full h-2 bg-indigo-100 rounded-full overflow-hidden shadow-inner">
                                    <div
                                        className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300 shadow-[0_0_10px_rgba(99,102,241,0.5)]"
                                        style={{ width: `${(uploadProgress.current / uploadProgress.total) * 100}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Media Content Area */}
                        <div className="flex-1 overflow-y-auto p-6 md:p-8 scrollbar-hide">
                            {viewMode === 'face' ? (
                                /* FACES VIEW */
                                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
                                    {isAnalyzing ? (
                                        <div className="flex flex-col items-center justify-center py-32 text-slate-400 bg-white/30 backdrop-blur-md rounded-3xl border border-white/40 mx-auto max-w-2xl shadow-sm">
                                            <div className="relative mb-8">
                                                <div className="w-20 h-20 rounded-full border-4 border-indigo-500/30 border-t-indigo-500 animate-spin"></div>
                                                <Scan className="absolute inset-0 m-auto text-indigo-500 animate-pulse" size={32} />
                                            </div>
                                            <h3 className="text-sm font-black uppercase tracking-widest text-slate-900 mb-2">Analyzing Facial Recognition</h3>
                                            <p className="text-xs font-medium text-slate-500">Scanning {activeCollection?.items.length} media items...</p>
                                        </div>
                                    ) : faceGroups.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center py-32 text-slate-400 bg-white/30 backdrop-blur-md rounded-3xl border border-white/40 mx-auto max-w-2xl shadow-sm">
                                            <div className="p-6 bg-slate-50 rounded-full mb-6">
                                                <UserX size={48} className="text-slate-300" />
                                            </div>
                                            <p className="text-sm font-black uppercase tracking-widest text-slate-800">No Faces Detected</p>
                                            <p className="text-xs mt-2 font-medium">AI could not identify unique people in this collection.</p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6 md:gap-8 p-4">
                                            {faceGroups.map((group) => (
                                                <div
                                                    key={group.id}
                                                    onClick={() => setSelectedPersonId(group.id)}
                                                    className="group flex flex-col items-center cursor-pointer p-4 rounded-2xl hover:bg-white/40 hover:backdrop-blur-sm transition-all duration-300"
                                                >
                                                    <div className="relative mb-5 w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32">
                                                        {/* Circular Avatar */}
                                                        <div className="w-full h-full rounded-full overflow-hidden border-4 border-white shadow-lg ring-1 ring-slate-200 group-hover:ring-indigo-500 group-hover:ring-offset-4 group-hover:shadow-indigo-200 transition-all duration-300">
                                                            <img
                                                                src={group.thumbnailUrl}
                                                                alt={group.name}
                                                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                                                            />
                                                        </div>
                                                        {/* AI Face Box Simulated Overlay on Hover */}
                                                        <div className="absolute inset-0 border-2 border-indigo-400 rounded-full opacity-0 group-hover:opacity-100 group-hover:scale-105 pointer-events-none transition-all duration-500">
                                                            <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-indigo-500"></div>
                                                            <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-indigo-500"></div>
                                                            <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-indigo-500"></div>
                                                            <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-indigo-500"></div>
                                                        </div>
                                                        {/* Count Badge */}
                                                        <div className="absolute -bottom-2 right-1 bg-indigo-600 text-white text-[10px] font-black px-2.5 py-1 rounded-full shadow-lg border-2 border-white scale-90 group-hover:scale-110 transition-transform duration-300">
                                                            {group.items.length}
                                                        </div>
                                                    </div>
                                                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest group-hover:text-indigo-600 transition-colors text-center">{group.name}</h4>
                                                    <p className="text-[9px] text-slate-400 font-bold mt-1 uppercase tracking-wider">Similar Faces</p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                /* STANDARD GRID VIEW */
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-5 w-full content-start pb-24 md:pb-0">

                                    <div
                                        onClick={handleUploadClick}
                                        className="group aspect-square border-2 border-dashed border-slate-300/60 bg-white/20 hover:bg-indigo-50/50 backdrop-blur-sm rounded-3xl flex flex-col items-center justify-center cursor-pointer hover:border-indigo-400 transition-all duration-300 shadow-sm"
                                    >
                                        <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center text-slate-400 group-hover:text-indigo-500 group-hover:scale-110 group-hover:shadow-md transition-all duration-300 mb-4 border border-slate-100">
                                            <Plus size={24} className="group-hover:rotate-90 transition-transform duration-300" strokeWidth={2.5} />
                                        </div>
                                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 group-hover:text-indigo-600 transition-colors">Add Files</span>
                                    </div>

                                    {getProcessedItems().map((item) => {
                                        const isSelected = selectedMediaIds.has(item.id);
                                        return (
                                            <div
                                                key={item.id}
                                                className={cn(
                                                    "group relative aspect-square bg-white rounded-3xl overflow-hidden cursor-pointer shadow-sm border transition-all duration-300",
                                                    isSelected 
                                                        ? "border-indigo-500 ring-4 ring-indigo-500/20 ring-offset-2 scale-[0.98]" 
                                                        : "border-white/60 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-100/50 hover:-translate-y-1"
                                                )}
                                                onClick={() => handlePreview(item)}
                                            >
                                                {item.type === 'photo' ? (
                                                    // If pending processing, show placeholder to avoid broken raw images
                                                    (item.processing_status === 'pending' || item.processing_status === 'processing') ? (
                                                        <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 relative overflow-hidden">
                                                            <div className="absolute inset-0 bg-slate-100/50 animate-pulse" />
                                                            <ImageIcon className="text-slate-300 relative z-10 mb-2" size={32} strokeWidth={1.5} />
                                                        </div>
                                                    ) : (
                                                        <img 
                                                            src={item.thumbnailUrl || item.url} 
                                                            alt={item.name} 
                                                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 bg-slate-50" 
                                                            loading="lazy"
                                                            onError={(e) => {
                                                                // Fallback for broken images
                                                                e.currentTarget.style.display = 'none';
                                                                const parent = e.currentTarget.parentElement;
                                                                if (parent) {
                                                                    parent.classList.add('flex', 'items-center', 'justify-center', 'bg-slate-100');
                                                                    // We can't easily inject a React component here, but the empty bg indicates issue
                                                                    // Alternatively, we could set a placeholder src if available
                                                                }
                                                            }}
                                                        />
                                                    )
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center bg-slate-900 relative overflow-hidden group-hover:scale-105 transition-transform duration-500">
                                                        <FileVideo size={48} className="text-slate-700 absolute opacity-50" />
                                                        {item.thumbnailUrl ? (
                                                            <img src={item.thumbnailUrl} className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-60 transition-opacity" alt="" />
                                                        ) : item.url ? (
                                                            <video src={item.url} className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:opacity-60 transition-opacity" />
                                                        ) : null}
                                                        
                                                        <div className="absolute inset-0 flex items-center justify-center opacity-80 group-hover:opacity-100 transition-opacity duration-300 scale-90 group-hover:scale-100">
                                                            <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/50 shadow-lg cursor-pointer">
                                                                <Play size={20} className="text-white fill-white ml-1" />
                                                            </div>
                                                        </div>
                                                        <div className="absolute bottom-3 right-3 px-2 py-1 bg-black/60 backdrop-blur-md rounded-md border border-white/10 text-[9px] font-black text-white uppercase tracking-wider shadow-sm">VIDEO</div>
                                                    </div>
                                                )}

                                                {activeBranding && activeBranding.logo && (
                                                    <div className={cn("absolute pointer-events-none transition-all duration-200 z-0", getWatermarkPositionClass(activeBranding.watermarkPosition || 'top-right'))}>
                                                        <img src={activeBranding.logo} alt="watermark" className="h-6 object-contain opacity-50 grayscale-[20%] drop-shadow-sm" />
                                                    </div>
                                                )}
                                                
                                                <div className={cn("absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent transition-opacity duration-300 pointer-events-none", isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100")} />
                                                
                                                <div className={cn("absolute top-3 left-3 transition-all duration-300 z-10 cursor-pointer scale-90 group-hover:scale-100", isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100")} onClick={(e) => toggleMediaSelection(item.id, e)}>
                                                    <div className={cn("w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all shadow-lg", isSelected ? "bg-indigo-500 border-indigo-500 text-white" : "bg-black/30 backdrop-blur-md border-white/60 hover:border-white hover:bg-black/50 text-transparent")}>
                                                        <Check size={14} className="stroke-[3]" />
                                                    </div>
                                                </div>

                                                <div className="absolute top-3 right-3 flex gap-2 z-10">
                                                    {(item.processing_status === 'pending' || item.processing_status === 'processing') && (
                                                        <div
                                                            className="p-1.5 bg-white/90 backdrop-blur-md rounded-lg text-indigo-600 border border-indigo-100 shadow-sm flex items-center gap-2 px-2.5 animate-pulse"
                                                            title={item.processing_status === 'processing' ? "Analyzing faces..." : "Queued for processing"}
                                                        >
                                                            <div className="w-2.5 h-2.5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                                                            <span className="text-[9px] font-black uppercase tracking-tighter">Scanning</span>
                                                        </div>
                                                    )}
                                                    <div className="opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-[-10px] group-hover:translate-y-0">
                                                        <button 
                                                            onClick={(e) => confirmDeleteMedia(item, e)} 
                                                            className="w-8 h-8 flex items-center justify-center bg-white/90 hover:bg-red-50 text-slate-400 hover:text-red-500 backdrop-blur-md rounded-xl transition-all border border-transparent hover:border-red-100 shadow-sm" 
                                                            title="Delete"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all duration-300 z-10 w-max translate-y-4 group-hover:translate-y-0 hidden sm:block">
                                                    <button onClick={(e) => handleDownloadMedia(item, e)} className="flex items-center gap-2 px-3 py-1.5 bg-white/95 text-slate-800 rounded-full text-[10px] font-black uppercase tracking-wider shadow-lg hover:shadow-xl hover:scale-105 transition-all active:scale-95">
                                                        <Download size={12} strokeWidth={2.5} /> Download
                                                    </button>
                                                </div>

                                                <div className={cn("absolute bottom-0 left-0 right-0 p-4 pt-8 bg-gradient-to-t from-black/90 to-transparent text-white transition-all duration-300 pointer-events-none", isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
                                                    <p className="text-[10px] font-bold truncate leading-tight drop-shadow-md pr-2">{item.name}</p>
                                                    <p className="text-[9px] text-slate-300 font-semibold mt-0.5 uppercase tracking-wide">{formatBytes(item.sizeBytes)}</p>
                                                </div>
                                            </div>
                                        )
                                    })}

                                    {/* Empty results message */}
                                    {getProcessedItems().length === 0 && searchQuery && (
                                        <div className="col-span-full py-16 text-center text-slate-400">
                                            <div className="w-16 h-16 bg-white/50 backdrop-blur-sm rounded-full flex items-center justify-center mx-auto mb-4 border border-white">
                                                <Search size={28} className="text-slate-300" />
                                            </div>
                                            <p className="text-sm font-black uppercase tracking-widest text-slate-500">No results found</p>
                                            <button onClick={() => { setSearchQuery(''); setMediaTypeFilter('all'); }} className="mt-3 text-[10px] font-bold uppercase tracking-wider text-indigo-600 hover:text-indigo-700 hover:underline">Clear all filters</button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </main>
                </div>
            </div>

            {/* --- MODALS --- */}

            {/* Move Media Modal */}
            <Modal
                isOpen={isMoveModalOpen}
                onClose={() => setIsMoveModalOpen(false)}
                title={`Move ${selectedMediaIds.size} ${selectedMediaIds.size === 1 ? 'file' : 'files'}`}
                className="max-w-md w-full"
                contentClassName="p-0 overflow-hidden flex flex-col bg-white"
            >
                <div className="bg-white flex flex-col max-h-[70vh]">
                    <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                        <div className="relative group">
                            <Search className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input
                                type="text"
                                placeholder="Search destination collection..."
                                value={moveSearchQuery}
                                onChange={e => setMoveSearchQuery(e.target.value)}
                                className="w-full ps-11 pe-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-300 transition-all outline-none text-start shadow-sm"
                            />
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                        <button
                            onClick={() => { setIsCreatingInMove(true); setSelectedDestinationId('NEW'); }}
                            className={cn(
                                "w-full flex items-center gap-3 p-3 rounded-xl transition-all border",
                                selectedDestinationId === 'NEW' ? "bg-indigo-50 border-indigo-200 shadow-sm" : "bg-white border-transparent hover:bg-slate-50"
                            )}
                        >
                            <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-md flex-shrink-0">
                                <Plus size={18} strokeWidth={3} />
                            </div>
                            <div className="flex-1 text-left">
                                <h4 className="text-xs font-black uppercase text-slate-900">Create New Collection</h4>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Move to a new folder</p>
                            </div>
                            {selectedDestinationId === 'NEW' && <Check size={16} className="text-indigo-600" strokeWidth={3} />}
                        </button>

                        {isCreatingInMove && selectedDestinationId === 'NEW' && (
                            <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100 mx-1 mb-2 animate-in slide-in-from-top-2">
                                <Input
                                    placeholder="New Collection Title"
                                    value={newMoveCollectionName}
                                    onChange={e => setNewMoveCollectionName(e.target.value)}
                                    autoFocus
                                    className="text-xs h-10 bg-white"
                                />
                            </div>
                        )}

                        <div className="h-px bg-slate-100 mx-2 my-2" />

                        {moveModalDestinations.length === 0 ? (
                            <div className="py-12 text-center text-slate-300">
                                <p className="text-[10px] font-black uppercase tracking-widest">No other collections found</p>
                            </div>
                        ) : (
                            moveModalDestinations.map(col => (
                                <button
                                    key={col.id}
                                    onClick={() => { setIsCreatingInMove(false); setSelectedDestinationId(col.id); }}
                                    className={cn(
                                        "w-full flex items-center gap-3 p-3 rounded-xl transition-all border",
                                        selectedDestinationId === col.id ? "bg-indigo-50 border-indigo-200 shadow-sm" : "bg-white border-transparent hover:bg-slate-50"
                                    )}
                                >
                                    <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-100 bg-white flex-shrink-0">
                                        {col.thumbnailUrl ? (
                                            <img src={col.thumbnailUrl} className="w-full h-full object-cover" alt="" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-slate-50">
                                                <FolderOpen size={16} className="text-slate-300" />
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 text-left">
                                        <h4 className="text-xs font-bold text-slate-900 truncate">{col.title}</h4>
                                        <p className="text-[10px] text-slate-400 font-medium">{col.photoCount} Photos • {col.videoCount} Videos</p>
                                    </div>
                                    {selectedDestinationId === col.id && <Check size={16} className="text-indigo-600" strokeWidth={3} />}
                                </button>
                            ))
                        )}
                    </div>

                    <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex gap-3">
                        <Button
                            variant="outline"
                            onClick={() => setIsMoveModalOpen(false)}
                            className="flex-1 bg-white h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-slate-50"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={() => handleMoveMedia()}
                            disabled={!selectedDestinationId || (selectedDestinationId === 'NEW' && !newMoveCollectionName.trim())}
                            className="flex-1 bg-slate-900 hover:bg-slate-800 text-white h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl shadow-lg border-transparent"
                        >
                            Move ({selectedMediaIds.size})
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Person Detail Modal (Face Group Result) */}
            <Modal
                isOpen={!!selectedPersonId}
                onClose={() => setSelectedPersonId(null)}
                title={selectedPerson?.name.toUpperCase() || 'PERSON DETAILS'}
                className="max-w-6xl w-full h-[85vh]"
                contentClassName="p-0 overflow-hidden flex flex-col bg-white"
            >
                <div className="flex-1 flex flex-col bg-slate-50/50 overflow-hidden relative">
                     {/* Background Grid Pattern inside modal */}
                    <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />

                    {/* Header / Info Strip */}
                    <div className="px-8 py-6 bg-white/80 backdrop-blur-md border-b border-slate-100 flex items-center justify-between flex-shrink-0 z-10">
                        <div className="flex items-center gap-5">
                            <div className="w-20 h-20 rounded-2xl overflow-hidden shadow-lg border-2 border-white ring-1 ring-indigo-100">
                                <img src={selectedPerson?.thumbnailUrl} className="w-full h-full object-cover" alt="" />
                            </div>
                            <div className="text-start">
                                <h3 className="text-xl font-black text-slate-900 tracking-tight uppercase">AI Identified Profile</h3>
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">
                                    Detected in <span className="text-indigo-600 font-black">{selectedPerson?.items.length} Files</span>
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <Button onClick={() => {
                                const items = selectedPersonPhotos || [];
                                items.forEach((item, idx) => {
                                    setTimeout(() => downloadMediaWithBranding(item, activeBranding), idx * 300);
                                });
                            }} className="bg-slate-900 hover:bg-slate-800 text-xs font-black uppercase tracking-widest h-11 px-6 rounded-xl shadow-lg border-transparent text-white transition-all hover:scale-105 active:scale-95">
                                <Download size={14} className="mr-2" strokeWidth={3} /> Download Results
                            </Button>
                        </div>
                    </div>

                    {/* Content Area - Filtered Media Grid */}
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar relative z-0">
                        {selectedPersonPhotos.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                                <div className="w-12 h-12 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mb-4"></div>
                                <p className="text-xs font-bold uppercase tracking-widest leading-loose text-center text-slate-500">Scanning matching photos...</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6 gap-6">
                                {selectedPersonPhotos.map((item) => (
                                    <div
                                        key={item.id}
                                        className="group relative aspect-square rounded-3xl overflow-hidden cursor-pointer shadow-sm border border-white bg-white hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
                                        onClick={() => handlePreview(item)}
                                    >
                                        <img src={item.url} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt="" />
                                        
                                        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-center pb-6">
                                            <div className="bg-white/10 backdrop-blur-md border border-white/20 text-white rounded-full p-3 shadow-lg transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300">
                                                <Maximize2 size={20} strokeWidth={2} />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </Modal>

            <Modal isOpen={isAddCollectionModalOpen} onClose={() => setIsAddCollectionModalOpen(false)} title="Create New Collection">
                <div className="space-y-4">
                    <Input label="Collection Name" placeholder="e.g. Reception, Pre-wedding Shoot" value={newCollectionName} onChange={(e) => setNewCollectionName(e.target.value)} autoFocus />
                    <div className="flex justify-end gap-3 pt-4">
                        <Button variant="outline" onClick={() => setIsAddCollectionModalOpen(false)}>Cancel</Button>
                        <Button onClick={handleCreateCollection} disabled={!newCollectionName.trim()} className="bg-[#0F172A]">Create</Button>
                    </div>
                </div>
            </Modal>

            {/* Rename Collection Modal */}
            <Modal isOpen={isEditCollectionModalOpen} onClose={() => setIsEditCollectionModalOpen(false)} title="Rename Collection">
                <div className="space-y-6 pt-2">
                    <Input 
                        label="Collection Name" 
                        placeholder="Enter new name" 
                        value={editingName} 
                        onChange={(e) => setEditingName(e.target.value)} 
                        autoFocus 
                        className="bg-white"
                    />
                    <div className="flex justify-end gap-3 pt-2">
                        <Button 
                            variant="outline" 
                            onClick={() => setIsEditCollectionModalOpen(false)}
                            className="bg-white h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-slate-50 border-slate-200"
                        >
                            Cancel
                        </Button>
                        <Button 
                            onClick={handleEditCollection} 
                            disabled={!editingName.trim()} 
                            className="bg-slate-900 h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-slate-800 shadow-lg"
                        >
                            Save Changes
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Delete Collection Modal */}
            <Modal isOpen={isDeleteCollectionModalOpen} onClose={() => setIsDeleteCollectionModalOpen(false)} title="Delete Collection">
                <div className="flex flex-col items-center text-center space-y-6 pt-2">
                    <div className="w-20 h-20 bg-red-50 rounded-2xl flex items-center justify-center mb-2 shadow-sm border border-red-100">
                        <AlertTriangle className="text-red-500 w-10 h-10" strokeWidth={1.5} />
                    </div>
                    <div className="space-y-3">
                        <h4 className="text-xl font-black text-slate-900 tracking-tight">{hasMediaInTarget ? 'Contains Media' : 'Delete this collection?'}</h4>
                        <div className="text-xs font-medium text-slate-500 max-w-xs mx-auto leading-relaxed">
                            {hasMediaInTarget ? (
                                <>This collection has <span className="font-bold text-slate-900">{targetCollection?.photoCount} photos</span> and <span className="font-bold text-slate-900">{targetCollection?.videoCount} videos</span>.<br />Are you sure you want to delete <span className="font-black text-slate-900 uppercase tracking-wide">{targetCollection?.title}</span>? All items inside will be permanently lost.</>
                            ) : (<>Are you sure you want to delete <span className="font-black text-slate-900 uppercase tracking-wide">{targetCollection?.title}</span>? </>)}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 w-full pt-4">
                        <Button 
                            variant="outline" 
                            onClick={() => setIsDeleteCollectionModalOpen(false)} 
                            className="w-full bg-white h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-slate-50 border-slate-200"
                        >
                            Cancel
                        </Button>
                        <Button 
                            onClick={handleDeleteCollection} 
                            className="w-full bg-red-600 hover:bg-red-700 text-white border-transparent h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl shadow-lg shadow-red-200"
                        >
                            {hasMediaInTarget ? 'Delete Anyway' : 'Delete'}
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Unpublish Event Modal */}
            <Modal isOpen={isUnpublishModalOpen} onClose={() => setIsUnpublishModalOpen(false)} title="Unpublish Event">
                <div className="flex flex-col items-center text-center space-y-6 pt-2">
                    <div className="w-20 h-20 bg-amber-50 rounded-2xl flex items-center justify-center mb-2 shadow-sm border border-amber-100">
                        <Lock className="text-amber-500 w-10 h-10" strokeWidth={1.5} />
                    </div>
                    <div className="space-y-3">
                        <h4 className="text-xl font-black text-slate-900 tracking-tight">Unpublish Event?</h4>
                        <div className="text-xs font-medium text-slate-500 max-w-xs mx-auto leading-relaxed">
                            Are you sure you want to unpublish this event? It will become unavailable for your client immediately.
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 w-full pt-4">
                        <Button 
                            variant="outline" 
                            onClick={() => setIsUnpublishModalOpen(false)} 
                            className="w-full bg-white h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-slate-50 border-slate-200"
                        >
                            Cancel
                        </Button>
                        <Button 
                            onClick={confirmUnpublish} 
                            className="w-full bg-amber-500 hover:bg-amber-600 text-white border-transparent h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl shadow-lg shadow-amber-200"
                        >
                            Unpublish
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Delete Single Media Modal */}
            <Modal isOpen={!!mediaToDelete} onClose={() => setMediaToDelete(null)} title="Delete Media">
                <div className="flex flex-col items-center text-center space-y-6 pt-2">
                    <div className="w-20 h-20 bg-red-50 rounded-2xl flex items-center justify-center mb-2 shadow-sm border border-red-100">
                        <Trash2 className="text-red-500 w-10 h-10" strokeWidth={1.5} />
                    </div>
                    <div className="space-y-3">
                        <h4 className="text-xl font-black text-slate-900 tracking-tight">Delete this item?</h4>
                        <div className="text-xs font-medium text-slate-500 max-w-xs mx-auto leading-relaxed">
                            Are you sure you want to delete <span className="font-black text-slate-900 uppercase tracking-wide">{mediaToDelete?.name}</span>? This action cannot be undone.
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 w-full pt-4">
                        <Button 
                            variant="outline" 
                            onClick={() => setMediaToDelete(null)} 
                            className="w-full bg-white h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-slate-50 border-slate-200"
                        >
                            Cancel
                        </Button>
                        <Button 
                            onClick={handleDeleteMedia} 
                            className="w-full bg-red-600 hover:bg-red-700 text-white border-transparent h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl shadow-lg shadow-red-200"
                        >
                            Delete Item
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Bulk Delete Modal */}
            <Modal 
                isOpen={isBulkDeleteModalOpen} 
                onClose={() => setIsBulkDeleteModalOpen(false)} 
                title={`Delete ${selectedMediaIds.size} Items`}
            >
                <div className="flex flex-col items-center text-center space-y-6 pt-2">
                    <div className="w-20 h-20 bg-red-50 rounded-2xl flex items-center justify-center mb-2 shadow-sm border border-red-100">
                        <Trash2 className="text-red-500 w-10 h-10" strokeWidth={1.5} />
                    </div>
                    <div className="space-y-3">
                        <h4 className="text-xl font-black text-slate-900 tracking-tight">Are you sure?</h4>
                        <div className="text-xs font-medium text-slate-500 max-w-xs mx-auto leading-relaxed">
                            You are about to delete <span className="font-black text-slate-900">{selectedMediaIds.size} items</span>. <br/>This action cannot be undone and these files will be permanently removed.
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 w-full pt-4">
                        <Button 
                            variant="outline" 
                            onClick={() => setIsBulkDeleteModalOpen(false)} 
                            className="w-full bg-white h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl hover:bg-slate-50 border-slate-200"
                        >
                            Cancel
                        </Button>
                        <Button 
                            onClick={handleBulkDelete} 
                            className="w-full bg-red-600 hover:bg-red-700 text-white border-transparent h-11 text-[11px] font-black uppercase tracking-[0.2em] rounded-xl shadow-lg shadow-red-200"
                        >
                            Delete All
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default EventDetailsPage;
