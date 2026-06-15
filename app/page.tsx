"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  Plus,
  Trash2,
  ExternalLink,
  RefreshCw,
  Download,
  Upload,
  Link2,
  X,
  Menu,
  User,
  Shield,
  Lock,
  Users,
  AlertCircle,
  Database,
  Cloud,
  Check,
  FolderOpen,
  Keyboard,
  Info,
  Calendar,
  Layers,
  Sparkles,
  DatabaseZap,
  CheckCircle,
  CheckCircle2,
  Edit,
  Sliders,
  Settings,
  Link
} from "lucide-react";

// Types
interface VideoCard {
  id: string;
  title: string;
  description: string;
  video_url: string;
  image_url: string;
  group_name: string;
  tags: string[];
  created_at: string;
  completed?: boolean;
}

// Helper to extract YouTube video ID
function getYouTubeVideoId(url: string): string | null {
  if (!url) return null;
  // Match standard watch URLs: watch?v=ID or &v=ID
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  if (match && match[2] && match[2].length === 11) {
    return match[2];
  }
  // Match shorts
  const shortsMatch = url.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
  if (shortsMatch && shortsMatch[1]) {
    return shortsMatch[1];
  }
  // Match direct embed with tailing ID
  const embedMatch = url.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
  if (embedMatch && embedMatch[1]) {
    return embedMatch[1];
  }
  return null;
}

// Helper to extract YouTube video ID and assemble the thumbnail cover URL
function getYouTubeThumbnail(url: string): string {
  const videoId = getYouTubeVideoId(url);
  if (videoId) {
    return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  }
  // Fallback on deterministic picsum seed to show unique cover images
  return `https://picsum.photos/seed/${encodeURIComponent(url.slice(-8) || "vault")}/400/225`;
}

// Helper to get clean domain name
function getCleanDomain(url: string): string {
  try {
    let cleanUrl = url;
    if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
      cleanUrl = "https://" + cleanUrl;
    }
    const parsed = new URL(cleanUrl);
    return parsed.hostname.replace(/^www\./, "");
  } catch (e) {
    return url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] || "مشاهده لینک";
  }
}

// Initial default starter data to populate on first-time use
const DEFAULT_GROUPS = ["شورت‌ ها", "ویدیوهای آموزشی", "فوتیج خام", "جلوه‌های صوتی"];

const DEFAULT_CARDS: VideoCard[] = [
  {
    id: "card-1",
    title: "آموزش اصلاح رنگ سینمایی",
    description: "تکنیک‌های عالی برای تطبیق رنگ ویدیوها در داوینچی ریزالو. پترن‌های آماده رو در لینک @https://google.com نگاه کنید.",
    video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    image_url: "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    group_name: "ویدیوهای آموزشی",
    tags: ["اصلاح_رنگ", "داوینچی", "پریمیر"],
    created_at: new Date().toISOString(),
    completed: true,
  },
  {
    id: "card-2",
    title: "ترنزیشن‌های کات سریع یوتیوب",
    description: "چند نمونه افکت ترنزیشن حرکتی برای جذاب‌تر کردن ادیت‌های یوتیوب. دانلود پالت از @https://soundbible.com",
    video_url: "https://www.youtube.com/watch?v=F3qO-E2zX3k",
    image_url: "https://img.youtube.com/vi/F3qO-E2zX3k/hqdefault.jpg",
    group_name: "شورت‌ ها",
    tags: ["ترنزیشن", "یوتیوب", "کات_سریع"],
    created_at: new Date(Date.now() - 3600000).toISOString(),
    completed: false,
  }
];

function generateRandomId() {
  return "user-" + Math.random().toString(36).substring(2, 11);
}

export default function Home() {
  // Sync state
  const [syncStatus, setSyncStatus] = useState<"synced" | "local" | "syncing" | "error">("local");
  const [syncErrorMessage, setSyncErrorMessage] = useState("");

  const getAuthHeaders = () => {
    let username = currentUser?.username || "";
    if (!username && typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("vault_user");
        if (cached) {
          username = JSON.parse(cached).username || "";
        }
      } catch (e) {}
    }
    return {
      "Content-Type": "application/json",
      "x-user-username": username,
    };
  };

  // States variables initialized unconditionally to prevent Hydration Mismatches (SSR vs Client state)
  const [groups, setGroups] = useState<string[]>(DEFAULT_GROUPS);
  const [cards, setCards] = useState<VideoCard[]>(DEFAULT_CARDS);

  const [selectedGroup, setSelectedGroup] = useState<string>("همه");
  const [searchQuery, setSearchQuery] = useState("");
  const [groupSearchQuery, setGroupSearchQuery] = useState("");
  
  // Modals status state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteGroupConfirmOpen, setIsDeleteGroupConfirmOpen] = useState(false);
  const [isDeleteCardConfirmOpen, setIsDeleteCardConfirmOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  
  const [groupToDelete, setGroupToDelete] = useState<string | null>(null);
  const [cardToDelete, setCardToDelete] = useState<string | null>(null);
  
  // Active editing card states
  const [editingCard, setEditingCard] = useState<VideoCard | null>(null);
  const [editCardUrl, setEditCardUrl] = useState("");
  const [editCardTitle, setEditCardTitle] = useState("");
  const [editCardDesc, setEditCardDesc] = useState("");
  const [editCardGroup, setEditCardGroup] = useState("");
  const [editCardTagsString, setEditCardTagsString] = useState("");
  const [editCardCompleted, setEditCardCompleted] = useState(false);

  // Custom form state for adding cards
  const [newCardUrl, setNewCardUrl] = useState("");
  const [newCardTitle, setNewCardTitle] = useState("");
  const [newCardDesc, setNewCardDesc] = useState("");
  const [newCardGroup, setNewCardGroup] = useState<string>(() => {
    return groups && groups.length > 0 ? groups[0] : "";
  });
  const [newCardTagsString, setNewCardTagsString] = useState("");

  // Active player card visual popup
  const [activePlayerCard, setActivePlayerCard] = useState<VideoCard | null>(null);

  // Quick link @ popup states
  const [isMentionPopupOpen, setIsMentionPopupOpen] = useState(false);
  const [mentionPopupType, setMentionPopupType] = useState<"add" | "edit" | null>(null);
  const [mentionUrlInput, setMentionUrlInput] = useState("");

  // Account system and user administration state
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountActiveTab, setAccountActiveTab] = useState<"profile" | "admin">("profile");
  const [userList, setUserList] = useState<any[]>([]);

  // Own Profile change states
  const [profileNewName, setProfileNewName] = useState("");
  const [profileNewPassword, setProfileNewPassword] = useState("");

  // Admin user list creation state
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [newIsAdmin, setNewIsAdmin] = useState(false);

  // Responsive mobile menu slider (state open/closed to allow 10% narrow view)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleOpenAddModal = () => {
    setIsAddModalOpen(true);
  };

  const handleConfirmMentionLink = () => {
    let rawUrl = mentionUrlInput.trim();
    if (!rawUrl) return;

    if (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")) {
      rawUrl = "https://" + rawUrl;
    }

    if (mentionPopupType === "add") {
      setNewCardDesc(prev => prev + rawUrl + " ");
    } else if (mentionPopupType === "edit") {
      setEditCardDesc(prev => prev + rawUrl + " ");
    }

    setIsMentionPopupOpen(false);
    setMentionPopupType(null);
    setMentionUrlInput("");
  };
  
  // File input ref for importing backup
  const fileInputRef = useRef<HTMLInputElement>(null);
  const settingsDropdownRef = useRef<HTMLDivElement>(null);

  // Shortcut key event listener (Alt + N, Alt + A, Alt + Space) - layout independent
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA" ||
        document.activeElement?.hasAttribute("contenteditable")
      ) {
        return;
      }
      
      const isAlt = e.altKey;
      const key = e.key.toLowerCase();
      
      // Checking key === "د" (Persian layout for N) or key === "n" or e.codeKeyN ensures shortcut works perfectly!
      if (isAlt && (key === "n" || key === "د" || e.code === "KeyN")) {
        e.preventDefault();
        handleOpenAddModal();
        if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard.readText()
            .then(text => {
              const trimmed = text.trim();
              const isPossibleVideoUrl = trimmed.toLowerCase().includes("youtu.be") || 
                                        trimmed.toLowerCase().includes("youtube.com") || 
                                        trimmed.toLowerCase().includes("vimeo.com") ||
                                        trimmed.toLowerCase().startsWith("http://") ||
                                        trimmed.toLowerCase().startsWith("https://");
              const isLenientUrl = trimmed.length > 3 && !trimmed.includes(" ") && (trimmed.includes(".") || trimmed.startsWith("http"));
              if (isPossibleVideoUrl || isLenientUrl || getYouTubeVideoId(trimmed)) {
                setNewCardUrl(trimmed);
              }
            })
            .catch(err => {
              console.warn("Clipboard read blocked or empty:", err);
            });
        }
      } else if (isAlt && (key === "a" || key === "ش" || e.code === "KeyA" || key === "space" || e.code === "Space")) {
        e.preventDefault();
        setIsAddModalOpen(prev => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Auto-focus input when Add Modal is opened
  useEffect(() => {
    if (isAddModalOpen) {
      setTimeout(() => {
        const input = document.getElementById("input-card-url") as HTMLInputElement;
        if (input) {
          input.focus();
          input.select();
        }
      }, 100);
    }
  }, [isAddModalOpen]);

  // Close Settings Dropdown click outside listener
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (settingsDropdownRef.current && !settingsDropdownRef.current.contains(e.target as Node)) {
        setIsSettingsOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutsideClick);
    return () => window.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Show inline helper tooltips reactively
  const showAddLinkHelper = newCardDesc.includes("@") && !newCardDesc.slice(newCardDesc.lastIndexOf("@")).includes(" ");
  const showEditLinkHelper = editCardDesc.includes("@") && !editCardDesc.slice(editCardDesc.lastIndexOf("@")).includes(" ");

  // Derive thumbnail preview reactively from input
  const thumbnailPreview = newCardUrl ? getYouTubeThumbnail(newCardUrl) : "";
  const editThumbnailPreview = editCardUrl ? getYouTubeThumbnail(editCardUrl) : "";

  // Local storage management helper
  const saveLocalData = (updatedGroups: string[], updatedCards: VideoCard[]) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("editor_vault_groups", JSON.stringify(updatedGroups));
      localStorage.setItem("editor_vault_cards", JSON.stringify(updatedCards));
    }
  };

  // Sync helper to fetch from remote Supabase
  const fetchFromSupabase = async () => {
    setSyncStatus("syncing");
    try {
      const res = await fetch("/api/supabase", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: "fetch" }),
      });
      const result = await res.json();
      
      if (result.success) {
        if (result.data && result.data.length > 0) {
          const parsedCards: VideoCard[] = result.data.map((item: any) => {
            let itemTags: string[] = [];
            try {
              if (typeof item.tags === "string") {
                itemTags = item.tags.split(",").map((t: string) => t.trim()).filter(Boolean);
              } else if (Array.isArray(item.tags)) {
                itemTags = item.tags;
              }
            } catch (e) {
              itemTags = [];
            }

            return {
              id: item.id || `card-${Math.random()}`,
              title: item.title || "بدون عنوان",
              description: item.description || "",
              video_url: item.video_url || item.url || "",
              image_url: item.image_url || getYouTubeThumbnail(item.video_url || item.url || ""),
              group_name: item.group_name || "عمومی",
              tags: itemTags,
              created_at: item.created_at || new Date().toISOString(),
              completed: !!item.completed,
            };
          });

          const remoteGroups = Array.from(new Set(parsedCards.map(c => c.group_name))).filter(Boolean);
          
          setCards(parsedCards);
          if (remoteGroups.length > 0) {
            setGroups(prev => {
              const combined = Array.from(new Set([...prev, ...remoteGroups]));
              localStorage.setItem("editor_vault_groups", JSON.stringify(combined));
              return combined;
            });
          }
          localStorage.setItem("editor_vault_cards", JSON.stringify(parsedCards));
        }
        setSyncStatus("synced");
        setSyncErrorMessage("");
      } else {
        if (result.error === "SUPABASE_KEY_MISSING") {
          setSyncStatus("local");
          setSyncErrorMessage("کلید Supabase تنظیم نشده است. برنامه در حالت لوکال کار می‌کند.");
        } else {
          setSyncStatus("error");
          setSyncErrorMessage(result.details || "خطا در برقراری ارتباط با Supabase");
        }
      }
    } catch (e: any) {
      setSyncStatus("error");
      setSyncErrorMessage("ارتباط با سرور برقرار نشد.");
    }
  };

  // Sync users list from remote Supabase (hossien_users)
  const fetchUsersFromSupabase = async () => {
    try {
      const res = await fetch("/api/supabase", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: "fetch", table: "hossien_users" }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setUserList(data.data);
        localStorage.setItem("vault_all_users_cache", JSON.stringify(data.data));
      } else {
        const cached = localStorage.getItem("vault_all_users_cache");
        if (cached) {
          setUserList(JSON.parse(cached));
        }
      }
    } catch (e) {
      console.error("Failed to load users from remote db, loading from cache", e);
      const cached = localStorage.getItem("vault_all_users_cache");
      if (cached) {
        setUserList(JSON.parse(cached));
      }
    }
  };

  const syncUpsertUserToSupabase = async (user: any) => {
    try {
      await fetch("/api/supabase", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: "upsert", table: "hossien_users", payload: user }),
      });
    } catch (e) {
      console.error("Failed to upsert user to remote DB", e);
    }
  };

  const syncDeleteUserFromSupabase = async (userId: string) => {
    try {
      await fetch("/api/supabase", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: "delete", table: "hossien_users", payload: { id: userId } }),
      });
    } catch (e) {
      console.error("Failed to delete user from remote DB", e);
    }
  };

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("vault_user");
      window.location.href = "/login";
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newPassword.trim() || !newName.trim()) {
      alert("لطفاً کلیه اطلاعات فیلدها را پر کنید.");
      return;
    }

    if (userList.some(u => u.username.toLowerCase() === newUsername.trim().toLowerCase())) {
      alert("کاربری با این نام کاربری هم‌اکنون وجود دارد.");
      return;
    }

    const newUser = {
      id: generateRandomId(),
      username: newUsername.trim(),
      password: newPassword.trim(),
      name: newName.trim(),
      is_admin: newIsAdmin,
      is_suspended: false,
      created_at: new Date().toISOString()
    };

    const updatedUsers = [...userList, newUser];
    setUserList(updatedUsers);
    localStorage.setItem("vault_all_users_cache", JSON.stringify(updatedUsers));
    
    setNewUsername("");
    setNewPassword("");
    setNewName("");
    setNewIsAdmin(false);

    if (currentUser?.role !== "guest") {
      await syncUpsertUserToSupabase(newUser);
      fetchUsersFromSupabase();
    }
    
    alert("کاربر جدید با موفقیت ساخته شد و با دیتابیس هماهنگ گردید!");
  };

  const handleToggleUserSuspend = async (user: any) => {
    if (user.username === "admin") {
      alert("امکان مسدودسازی مدیر اصلی سیستم وجود ندارد.");
      return;
    }

    const confirmation = window.confirm(
      user.is_suspended 
        ? `آیا مطمئن هستید که می‌خواهید کاربر "${user.name}" را رفع مسدودیت کنید؟`
        : `آیا مطمئن هستید که می‌خواهید کاربر "${user.name}" را مسدود کنید؟`
    );
    if (!confirmation) return;

    const updatedUsers = userList.map(u => {
      if (u.id === user.id) {
        return { ...u, is_suspended: !u.is_suspended };
      }
      return u;
    });

    setUserList(updatedUsers);
    localStorage.setItem("vault_all_users_cache", JSON.stringify(updatedUsers));

    if (currentUser?.role !== "guest") {
      await syncUpsertUserToSupabase({ ...user, is_suspended: !user.is_suspended });
      fetchUsersFromSupabase();
    }
  };

  const handleDeleteUser = async (userId: string, userName: string, userUsername: string) => {
    if (userUsername === "admin") {
      alert("امکان حذف حساب مدیر اصلی سیستم وجود ندارد.");
      return;
    }

    const confirmation = window.confirm(`آیا نسبت به حذف کردن کامل کاربر "${userName}" مطمئن هستید؟`);
    if (!confirmation) return;

    const updatedUsers = userList.filter(u => u.id !== userId);
    setUserList(updatedUsers);
    localStorage.setItem("vault_all_users_cache", JSON.stringify(updatedUsers));

    if (currentUser?.role !== "guest") {
      await syncDeleteUserFromSupabase(userId);
      fetchUsersFromSupabase();
    }
  };

  const handleUpdateOwnProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileNewName.trim()) {
      alert("نام نمایشی نمی‌تواند خالی باشد.");
      return;
    }

    const updatedSelf = {
      ...currentUser,
      name: profileNewName.trim(),
    };

    const targetInList = userList.find(u => u.username === currentUser.username);
    if (targetInList) {
      const fullUserUpdate = {
        ...targetInList,
        name: profileNewName.trim(),
        password: profileNewPassword.trim() ? profileNewPassword.trim() : targetInList.password
      };
      
      const nextList = userList.map(u => u.id === fullUserUpdate.id ? fullUserUpdate : u);
      setUserList(nextList);
      localStorage.setItem("vault_all_users_cache", JSON.stringify(nextList));
      
      if (currentUser?.role !== "guest") {
        await syncUpsertUserToSupabase(fullUserUpdate);
      }
    }

    localStorage.setItem("vault_user", JSON.stringify(updatedSelf));
    setCurrentUser(updatedSelf);
    
    setProfileNewPassword("");
    alert("اطلاعات حساب کاربری شما با موفقیت بروزرسانی شد!");
    setIsAccountModalOpen(false);
  };

  // Initialize on component mount safely
  useEffect(() => {
    // Load local storage data safely on the client side once mounted inside a deferred block to prevent cascading render warnings
    const loadTimer = setTimeout(() => {
      // 1. Guard check for unauthorized users
      if (typeof window !== "undefined") {
        const activeUserStr = localStorage.getItem("vault_user");
        if (!activeUserStr) {
          window.location.href = "/login";
          return;
        }
        try {
          const parsed = JSON.parse(activeUserStr);
          setCurrentUser(parsed);
          setProfileNewName(parsed.name || "");
        } catch (err) {
          window.location.href = "/login";
          return;
        }
      }

      let isGuestUser = false;
      if (typeof window !== "undefined") {
        const cachedGroups = localStorage.getItem("editor_vault_groups");
        const cachedCards = localStorage.getItem("editor_vault_cards");
        
        let loadedGroups = DEFAULT_GROUPS;
        if (cachedGroups) {
          try {
            loadedGroups = JSON.parse(cachedGroups);
            setGroups(loadedGroups);
          } catch (e) {
            console.error("Failed to parse cached groups", e);
          }
        }
        
        if (cachedCards) {
          try {
            setCards(JSON.parse(cachedCards));
          } catch (e) {
            console.error("Failed to parse cached cards", e);
          }
        }

        if (loadedGroups.length > 0) {
          setNewCardGroup(loadedGroups[0]);
        }

        // Check if role is guest
        const activeUserStr = localStorage.getItem("vault_user");
        if (activeUserStr) {
          try {
            const parsed = JSON.parse(activeUserStr);
            isGuestUser = parsed.role === "guest";
          } catch (e) {}
        }
      }

      // Proactively trigger database sync and user loading only if NOT guest
      if (!isGuestUser) {
        fetchFromSupabase();
        fetchUsersFromSupabase();
      } else {
        setSyncStatus("local");
        setSyncErrorMessage("");
      }
    }, 0);

    return () => clearTimeout(loadTimer);
  }, []);

  // Push single change to Supabase (upsert)
  const syncUpsertToSupabase = async (card: VideoCard) => {
    try {
      const res = await fetch("/api/supabase", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          action: "upsert",
          payload: {
            id: card.id,
            title: card.title,
            description: card.description,
            video_url: card.video_url,
            image_url: card.image_url,
            group_name: card.group_name,
            tags: card.tags.join(","), // Store as comma-separated string
            created_at: card.created_at,
          }
        }),
      });
      const result = await res.json();
      if (result.success) {
        setSyncStatus("synced");
      } else {
        if (result.error !== "SUPABASE_KEY_MISSING") {
          setSyncStatus("error");
        }
      }
    } catch (e) {
      setSyncStatus("error");
    }
  };

  // Delete card from Supabase
  const syncDeleteFromSupabase = async (id: string) => {
    try {
      const res = await fetch("/api/supabase", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          action: "delete",
          payload: { id }
        }),
      });
      const result = await res.json();
      if (result.success) {
        setSyncStatus("synced");
      }
    } catch (e) {
      setSyncStatus("error");
    }
  };

  // Toggle completed status directly from card view
  const handleToggleCardCompletedDirect = (e: React.MouseEvent, card: VideoCard) => {
    e.stopPropagation();
    const updated = { ...card, completed: !card.completed };
    const nextCards = cards.map(c => c.id === card.id ? updated : c);
    setCards(nextCards);
    saveLocalData(groups, nextCards);
    syncUpsertToSupabase(updated);
  };

  // Open Player Modal
  const handleOpenPlayerModal = (card: VideoCard) => {
    setActivePlayerCard(card);
  };

  // Open Edit Card Modal
  const handleOpenEditModal = (card: VideoCard) => {
    setEditingCard(card);
    setEditCardUrl(card.video_url || "");
    setEditCardTitle(card.title || "");
    setEditCardDesc(card.description || "");
    setEditCardGroup(card.group_name || groups[0] || "عمومی");
    setEditCardTagsString(card.tags ? card.tags.map(t => `#${t}`).join(" ") : "");
    setEditCardCompleted(!!card.completed);
  };

  // Save Card edits from modal
  const handleSaveCardEdits = () => {
    if (!editingCard || !editCardUrl.trim() || !editCardTitle.trim()) return;

    const tags = editCardTagsString
      .split(/[\s,،]+/)
      .map(t => t.trim().replace(/^#/, ""))
      .filter(Boolean);

    const updated: VideoCard = {
      ...editingCard,
      title: editCardTitle.trim(),
      description: editCardDesc.trim(),
      video_url: editCardUrl.trim(),
      image_url: editCardUrl.trim() !== editingCard.video_url ? getYouTubeThumbnail(editCardUrl.trim()) : editingCard.image_url,
      group_name: editCardGroup || groups[0] || "عمومی",
      tags: tags,
      completed: editCardCompleted,
    };

    const nextCards = cards.map(c => c.id === editingCard.id ? updated : c);
    setCards(nextCards);
    saveLocalData(groups, nextCards);
    syncUpsertToSupabase(updated);

    // Close Modal
    setEditingCard(null);
  };

  // Group Management Actions
  const handleAddGroup = () => {
    if (!groupSearchQuery.trim()) return;
    
    const formatted = groupSearchQuery.trim();
    if (groups.includes(formatted)) {
      setSelectedGroup(formatted);
      setGroupSearchQuery("");
      return;
    }

    const nextGroups = [...groups, formatted];
    setGroups(nextGroups);
    saveLocalData(nextGroups, cards);
    setSelectedGroup(formatted);
    setGroupSearchQuery("");
  };

  const handleTriggerGroupDelete = () => {
    if (selectedGroup === "همه" || !selectedGroup) return;
    setGroupToDelete(selectedGroup);
    setIsDeleteGroupConfirmOpen(true);
  };

  const execDeleteGroup = async () => {
    if (!groupToDelete) return;
    const nextGroups = groups.filter(g => g !== groupToDelete);
    const nextCards = cards.filter(c => c.group_name !== groupToDelete);
    
    const deletedCards = cards.filter(c => c.group_name === groupToDelete);
    for (const dc of deletedCards) {
      syncDeleteFromSupabase(dc.id);
    }
    
    setGroups(nextGroups);
    setCards(nextCards);
    saveLocalData(nextGroups, nextCards);
    
    setSelectedGroup("همه");
    setIsDeleteGroupConfirmOpen(false);
    setGroupToDelete(null);
  };

  // Card Management Actions
  const handleAddNewCard = async () => {
    if (!newCardUrl.trim() || !newCardTitle.trim()) return;

    const tags = newCardTagsString
      .split(/[\s,،]+/)
      .map(t => t.trim().replace(/^#/, ""))
      .filter(Boolean);

    const newCard: VideoCard = {
      id: `card-${Date.now()}`,
      title: newCardTitle.trim(),
      description: newCardDesc.trim(),
      video_url: newCardUrl.trim(),
      image_url: thumbnailPreview || getYouTubeThumbnail(newCardUrl.trim()),
      group_name: newCardGroup || (groups[0] || "عمومی"),
      tags: tags,
      created_at: new Date().toISOString(),
      completed: false,
    };

    const nextCards = [newCard, ...cards];
    setCards(nextCards);
    saveLocalData(groups, nextCards);

    syncUpsertToSupabase(newCard);

    // Reset Form
    setNewCardUrl("");
    setNewCardTitle("");
    setNewCardDesc("");
    setNewCardTagsString("");
    setIsAddModalOpen(false);
  };

  const handleTriggerCardDelete = (id: string) => {
    setCardToDelete(id);
    setIsDeleteCardConfirmOpen(true);
  };

  const execDeleteCard = async () => {
    if (!cardToDelete) return;
    const nextCards = cards.filter(c => c.id !== cardToDelete);
    setCards(nextCards);
    saveLocalData(groups, nextCards);

    syncDeleteFromSupabase(cardToDelete);

    if (editingCard?.id === cardToDelete) {
      setEditingCard(null);
    }

    setIsDeleteCardConfirmOpen(false);
    setCardToDelete(null);
  };

  // Parse @mentions and #hashtags in card description
  const renderParsedText = (text: string) => {
    if (!text) return null;
    const words = text.split(/(\s+)/);
    return words.map((word, idx) => {
      if (word.startsWith("@")) {
        const cleanVal = word.slice(1);
        let href = cleanVal;
        if (!href.startsWith("http://") && !href.startsWith("https://")) {
          href = `https://${href}`;
        }
        return (
          <a
            key={idx}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            id={`mention-link-${idx}`}
            className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-mono text-[11px] border border-emerald-500/20 shadow-[0_0_8px_rgba(16,185,129,0.1)] transition-all mx-0.5"
            onClick={(e) => {
              e.stopPropagation();
            }}
          >
            🔗 {getCleanDomain(cleanVal)}
          </a>
        );
      }
      
      if (word.startsWith("#")) {
        return (
          <span
            key={idx}
            className="text-amber-400 font-medium whitespace-nowrap mx-0.5 text-[11px]"
          >
            {word}
          </span>
        );
      }
      
      return <span key={idx} className="text-gray-300">{word}</span>;
    });
  };

  // Export Data to local file JSON
  const handleExportData = () => {
    const backup = {
      version: "1.0",
      groups: groups,
      cards: cards,
      exportedAt: new Date().toISOString()
    };
    
    const dataStrStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backup, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStrStr);
    downloadAnchor.setAttribute("download", `editor-vault-backup-${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setIsSettingsOpen(false);
  };

  // Import Data from selected backup JSON
  const handleImportDataTrigger = () => {
    fileInputRef.current?.click();
    setIsSettingsOpen(false);
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json && Array.isArray(json.groups) && Array.isArray(json.cards)) {
          const mergedGroups = Array.from(new Set([...groups, ...json.groups]));
          const importedCardsMap = new Map(json.cards.map((c: VideoCard) => [c.id, c]));
          const existingCardsFiltered = cards.filter(c => !importedCardsMap.has(c.id));
          const mergedCards = [...json.cards, ...existingCardsFiltered];

          setGroups(mergedGroups);
          setCards(mergedCards);
          saveLocalData(mergedGroups, mergedCards);

          for (const card of json.cards) {
            await syncUpsertToSupabase(card);
          }

          alert("اطلاعات شما با موفقیت بازیابی و با دیتابیس همگام شد!");
        } else {
          alert("فرمت فایل پشتیبان نامعتبر است.");
        }
      } catch (err) {
        alert("خطا در خواندن فایل پشتیبان. مطمئن شوید فایل دیتای معتبر انتخاب کرده‌اید.");
      }
    };
    reader.readAsText(file);
    e.target.value = ""; // reset
  };

  // Filter groups matches search
  const filteredGroupsList = groups.filter(g => 
    g.toLowerCase().includes(groupSearchQuery.toLowerCase())
  );

  // Filter cards based on selected group & global search query
  const filteredCards = cards.filter(card => {
    const matchGroup = selectedGroup === "همه" || card.group_name === selectedGroup;
    const matchSearch = 
      card.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      card.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      card.video_url.toLowerCase().includes(searchQuery.toLowerCase()) ||
      card.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    
    return matchGroup && matchSearch;
  });

  return (
    <main className="h-screen flex flex-col bg-[#050508] text-[#E4E4E7] overflow-hidden font-vazir relative">
      <div className="absolute top-0 left-0 right-0 h-[500px] bg-gradient-to-b from-indigo-950/15 via-[#050508]/2 to-transparent pointer-events-none z-0"></div>

      {/* 1. STYLISH HEADER */}
      <header className="h-16 flex items-center justify-between px-4 sm:px-6 border-b border-white/[0.08] bg-[#1a1b24]/95 backdrop-blur-md z-20 select-none relative">
        {/* RIGHT SIDE of screen in RTL (First Child): Logo on desktop, Search + Hamburger on mobile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mobile view: Search bar + Hamburger menu placed on the right */}
          <div className="flex md:hidden items-center gap-2">
            {/* Global Search with compact width */}
            <div className="relative flex items-center">
              <Search className="absolute right-2.5 top-2.5 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
              <input
                type="text"
                id="mob-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو..."
                className="w-28 sm:w-36 bg-white/[0.04] hover:bg-white/[0.07] focus:bg-[#0E0E12] border border-white/[0.08] focus:border-indigo-500/60 rounded-full py-1.5 pr-8 pl-3 text-xs text-gray-100 placeholder-gray-500 transition-all duration-300 ease-out focus:outline-none focus:shadow-[0_0_15px_rgba(99,102,241,0.2)] font-vazir"
              />
            </div>

            {/* Hamburger button immediately after Search Bar */}
            <button
              id="btn-sidebar-hamburger"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] rounded-xl flex items-center justify-center text-gray-300 hover:text-white transition-all cursor-pointer shrink-0"
              title={isMobileMenuOpen ? "بستن منو" : "باز کردن منو کشویی"}
            >
              {isMobileMenuOpen ? (
                <X className="w-4 h-4 text-indigo-400 animate-pulse" />
              ) : (
                <Menu className="w-4 h-4 text-gray-400" />
              )}
            </button>
          </div>

          {/* Desktop view only: Logo Icon and Wording branding */}
          <div className="hidden md:flex items-center gap-2 sm:gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 bg-gradient-to-br from-indigo-500 via-indigo-600 to-purple-700 rounded-xl flex items-center justify-center text-white shadow-md shadow-indigo-950/60 relative group overflow-hidden shrink-0">
              <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white transform group-hover:rotate-6 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
              </svg>
            </div>
            <div>
              <h1 className="text-xs sm:text-sm font-black tracking-widest text-white font-space leading-tight">
                EDITOR<span className="text-indigo-400">VAULT</span>
              </h1>
              <div className="flex items-center gap-1 leading-none">
                <span className="inline-block w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <p className="text-[8px] sm:text-[9px] text-gray-400 font-bold tracking-tight">پنل هماهنگ ادیت ویدیو</p>
              </div>
            </div>
          </div>
        </div>

        {/* LEFT SIDE of screen in RTL (Second Child): Search + Settings + Add on desktop, Settings + Add on mobile */}
        <div className="flex items-center gap-2 md:gap-3">
          {/* Mobile view only: Settings combined with Add Video button on the left edge */}
          <div className="flex md:hidden items-center gap-2">
            <div className="relative">
              <button
                id="btn-backup-settings-toggle-mobile"
                onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                className="w-9 h-9 flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.08] active:scale-95 text-gray-300 hover:text-white rounded-full border border-white/[0.06] transition-all cursor-pointer"
                title="پشتیبان‌گیری و ابزارهای داده"
              >
                <Settings className={`w-4 h-4 ${isSettingsOpen ? "rotate-95 text-indigo-400" : ""} transition-transform duration-300`} />
              </button>
            </div>

            <button
              id="btn-open-add-dialog-mobile"
              onClick={() => handleOpenAddModal()}
              className="w-9 h-9 flex items-center justify-center bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-full transition-all cursor-pointer shadow-lg shadow-indigo-950/50 hover:scale-105 shrink-0"
              title="افزودن کارت ویدیو جدید (Alt + N)"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>

          {/* Desktop view only: Search + Settings Popover & Create button */}
          <div className="hidden md:flex items-center gap-2 md:gap-3">
            {/* Global Search with expanding animation on focus */}
            <div className="relative flex items-center">
              <Search className="absolute right-3.5 top-2.5 w-4 h-4 text-gray-500 pointer-events-none" />
              <input
                type="text"
                id="global-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو..."
                className="w-28 sm:w-48 md:w-64 focus:w-36 sm:focus:w-56 md:focus:w-80 bg-white/[0.04] hover:bg-white/[0.07] focus:bg-[#0E0E12] border border-white/[0.08] focus:border-indigo-500/60 rounded-full py-1.5 pr-9 pl-4 text-xs text-gray-100 placeholder-gray-500 transition-all duration-300 ease-out focus:outline-none focus:shadow-[0_0_15px_rgba(99,102,241,0.2)] font-vazir"
              />
            </div>

            <div className="relative" ref={settingsDropdownRef}>
              <button
                id="btn-backup-settings-toggle"
                onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                className="w-9 h-9 flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.08] active:scale-95 text-gray-300 hover:text-white rounded-full border border-white/[0.06] transition-all cursor-pointer"
                title="پشتیبان‌گیری و ابزارهای داده"
              >
                <Settings className={`w-4 h-4 ${isSettingsOpen ? "rotate-95 text-indigo-400" : ""} transition-transform duration-300`} />
              </button>
            </div>

            <button
              id="btn-open-add-dialog"
              onClick={() => handleOpenAddModal()}
              className="w-9 h-9 flex items-center justify-center bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-full transition-all cursor-pointer shadow-lg shadow-indigo-950/50 hover:scale-105 shrink-0"
              title="افزودن کارت ویدیو جدید (Alt + N)"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Global Floating Settings Dropdown Menu */}
        <AnimatePresence>
          {isSettingsOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="absolute left-4 md:left-24 top-16 w-56 bg-[#0E0E14] border border-white/[0.08] rounded-xl shadow-2xl p-2 z-50 text-right backdrop-blur-xl"
            >
              <p className="text-[10px] text-gray-500 px-3 py-1.5 font-bold border-b border-white/[0.04] mb-1 font-mono uppercase tracking-wider">تنظیمات دیتابیس و بکاپ</p>
              
              <button
                onClick={handleExportData}
                className="w-full flex items-center justify-between px-3 py-2 text-xs text-gray-300 hover:text-white hover:bg-white/[0.04] rounded-lg transition-colors text-right cursor-pointer"
              >
                <span>دانلود فایل پشتیبان (بکاپ)</span>
                <Download className="w-3.5 h-3.5 text-indigo-400" />
              </button>

              <button
                onClick={handleImportDataTrigger}
                className="w-full flex items-center justify-between px-3 py-2 text-xs text-gray-300 hover:text-white hover:bg-white/[0.04] rounded-lg transition-colors text-right cursor-pointer"
              >
                <span>وارد کردن فایل بکاپ</span>
                <Upload className="w-3.5 h-3.5 text-indigo-400" />
              </button>

              <div className="border-t border-white/[0.04] my-1 pt-1.5 px-3">
                <p className="text-[9px] text-gray-500 leading-relaxed font-vazir">وضعیت فعلی همگام‌سازی:</p>
                <div className="flex items-center gap-1.5 mt-1">
                  {syncStatus === "synced" && (
                    <span className="flex items-center gap-1.5 text-emerald-400 text-[10px] font-bold">
                      <Cloud className="w-3 h-3" /> Cloud Sync فعال
                    </span>
                  )}
                  {syncStatus === "syncing" && (
                    <span className="flex items-center gap-1.5 text-indigo-400 text-[10px]">
                      <RefreshCw className="w-3 h-3 animate-spin" /> در حال اتصال...
                    </span>
                  )}
                  {syncStatus === "local" && (
                    <span className="flex items-center gap-1.5 text-zinc-400 text-[10px]">
                      <Database className="w-3 h-3" /> حالت آفلاین (لوکال)
                    </span>
                  )}
                  {syncStatus === "error" && (
                    <span className="flex items-center gap-1.5 text-rose-400 text-[10px]">
                      <AlertCircle className="w-3 h-3" /> خطای بارگذاری آنلاین
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleImportFileChange}
          accept=".json"
          className="hidden"
        />
      </header>

      {/* 2. LAYOUT: SIDEBAR (DESKTOP + RESPONSIVE MOBILE DRAWER) + CARD CONTAINER */}
      <div className="flex-1 flex overflow-hidden relative z-10">
        
        {/* Mobile-only menu backdrop blur / dismiss panel - strictly covers workspace below the Header */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-[4px] z-30 md:hidden pointer-events-auto transition-all duration-300"
            />
          )}
        </AnimatePresence>
        
        {/* Responsive Dual-Mode Sidebar (Hidden on mobile by default, slides on top when open; standard 240px static sidebar on desktop) */}
        <aside
          className={`flex flex-col border-l border-white/[0.08] bg-[#15161f]/95 overflow-hidden transition-all duration-300 select-none gap-4 shrink-0 pt-4 px-4 pb-0 md:pt-5 md:px-5 md:pb-0 h-full z-20
            ${isMobileMenuOpen 
              ? "absolute md:relative top-0 md:top-auto right-0 bottom-0 h-full md:h-full w-[280px] md:w-[240px] shadow-2xl z-40 bg-[#15161f] flex animate-in slide-in-from-right duration-200" 
              : "hidden md:flex md:relative w-[240px]"
            }
          `}
        >
          {/* Mobile menu close button + branding on top of sidebar */}
          <div className="flex md:hidden items-center justify-between pb-3.5 border-b border-white/[0.06] shrink-0 mb-1">
            <span className="text-xs font-black tracking-widest text-white font-space leading-none">
              EDITOR<span className="text-indigo-400">VAULT</span>
            </span>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-1.5 bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] rounded-lg text-gray-400 hover:text-white transition-all cursor-pointer"
              title="بستن منو"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Label Group segment */}
          <div className="flex items-center justify-between text-gray-400 font-bold text-xs pb-1 border-b border-white/[0.04] shrink-0">
            <span className="text-[10px] uppercase tracking-widest font-mono text-gray-500">دسته‌بندی‌ها</span>
            <span className="text-[10px] bg-white/[0.04] text-gray-400 px-2 py-0.5 rounded font-space">
              {groups.length}
            </span>
          </div>

          {/* Single-line Group Action input */}
          <div className="flex items-center gap-1 bg-white/[0.02] p-1.5 rounded-lg border border-white/[0.06] hover:border-white/[0.12] transition-colors shrink-0">
            <input
              type="text"
              id="group-inline-action-input"
              value={groupSearchQuery}
              onChange={(e) => setGroupSearchQuery(e.target.value)}
              placeholder="دسته‌بندی جدید..."
              className="w-full bg-transparent text-xs text-gray-200 placeholder-gray-600 border-none focus:outline-none pr-1 focus:ring-0"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddGroup();
              }}
            />
            
            <button
              id="btn-group-inline-add"
              onClick={handleAddGroup}
              title="ایجاد دسته‌بندی جدید"
              className="p-1 rounded hover:bg-indigo-600/20 hover:text-indigo-400 text-gray-500 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>

            <button
              id="btn-group-inline-delete"
              onClick={handleTriggerGroupDelete}
              disabled={selectedGroup === "همه" || !selectedGroup}
              title="حذف دسته‌بندی فعال"
              className="p-1 rounded hover:bg-rose-950/40 hover:text-rose-400 text-gray-500 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Group scroll menu selection - middle flex-1 keeps it dynamic */}
          <div className="flex-1 flex flex-col gap-1 mt-1 overflow-hidden">
            {/* All Videos trigger */}
            <button
              id="group-all-select"
              onClick={() => setSelectedGroup("همه")}
              className={`flex items-center justify-between rounded-lg transition-all text-right cursor-pointer shrink-0 px-3 py-2.5 text-xs font-semibold
                ${selectedGroup === "همه"
                  ? "bg-indigo-600/10 text-indigo-400 border border-indigo-500/20"
                  : "hover:bg-white/[0.03] text-gray-400 hover:text-gray-200 border border-transparent"
                }
              `}
              title="همه ویدیوها"
            >
              <span>همه ویدیوها</span>
              <span className="font-space text-[10px] opacity-70 bg-black/40 px-2 py-0.5 rounded">
                {cards.length}
              </span>
            </button>

            {/* Individual categories row - scrollable container */}
            <div className="flex-1 flex flex-col gap-1 overflow-y-auto mt-1 pr-0.5">
              {filteredGroupsList.map((g, i) => {
                const countOfCardsInGroup = cards.filter(c => c.group_name === g).length;
                const matchesActive = selectedGroup === g;
                return (
                  <button
                    key={`${g}-${i}`}
                    id={`group-select-${g}`}
                    onClick={() => setSelectedGroup(g)}
                    className={`flex items-center justify-between rounded-lg transition-all text-right cursor-pointer px-3 py-2 text-xs font-medium
                      ${matchesActive
                        ? "bg-indigo-600/10 text-indigo-400 border border-indigo-500/20"
                        : "hover:bg-white/[0.03] text-gray-400 hover:text-gray-200 border border-transparent"
                      }
                    `}
                    title={g}
                  >
                    <span className="truncate pr-1">{g}</span>
                    <span className="font-space text-[10px] opacity-70 bg-black/40 px-1.5 py-0.5 rounded">
                      {countOfCardsInGroup}
                    </span>
                  </button>
                );
              })}
              
              {filteredGroupsList.length === 0 && (
                <div className="text-center text-[10px] text-gray-500 mt-4 py-3 border border-white/[0.05] border-dashed rounded-lg">
                  گروهی وجود ندارد
                </div>
              )}
            </div>
          </div>

          {/* Account Profile Setup + Instructions Footer Block - pinned/stuck permanently at the bottom on all devices with bottom padding for perfect alignment */}
          <div className="mt-auto flex flex-col gap-2.5 pt-3 pb-4 md:pb-5 border-t border-white/[0.04] bg-[#15161f] shrink-0">
            {/* Beautiful Profile Widget Container */}
            <div
              id="sidebar-account-panel-btn"
              onClick={() => setIsAccountModalOpen(true)}
              className="bg-indigo-500/5 hover:bg-indigo-500/10 rounded-xl border border-indigo-500/10 hover:border-indigo-500/30 flex items-center justify-between p-3 transition-all cursor-pointer group"
              title="مشاهده و مدیریت حساب کاربری"
            >
              <div className="flex items-center gap-2.5 w-full">
                <div className="w-8 h-8 rounded-full bg-indigo-600/20 text-indigo-400 flex items-center justify-center font-bold text-xs border border-indigo-500/20 shadow-inner shrink-0 group-hover:scale-105 transition-transform">
                  {currentUser?.name ? currentUser.name[0] : "م"}
                </div>
                <div className="text-right flex-1 truncate">
                  <p className="text-[11px] font-bold text-white group-hover:text-indigo-300 transition-colors truncate">
                    {currentUser?.name || "کاربر سیستم"}
                  </p>
                  <p className="text-[9px] text-gray-400 font-medium">
                    {currentUser?.is_admin ? "مدیر سیستم (ادمین)" : currentUser?.role === "guest" ? "حساب مهمان" : "کاربر ادیتور"}
                  </p>
                </div>
                <span className="text-[9.5px] text-gray-500 group-hover:text-indigo-400 transition-colors pl-1 shrink-0">◀</span>
              </div>
            </div>

            {/* Sidebar keyboard manual instructions */}
            <div className="bg-white/[0.02] p-3 rounded-lg border border-white/[0.04] flex flex-col gap-1">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-mono flex items-center gap-1">
                <Keyboard className="w-3 h-3 text-indigo-400" /> میانبرهای سریع
              </p>
              <p className="text-[10px] text-gray-400 leading-relaxed font-vazir">
                کلید ترکیبی <kbd className="px-1 bg-white/[0.08] text-white rounded font-mono text-[9px]">Alt + N</kbd> را فشار دهید تا پنجره کارت جدید باز شود.
              </p>
            </div>
          </div>
        </aside>

        {/* 3. MAIN WORKSPACE PANEL */}
        <section
          className="flex-1 bg-[#090b11] p-4 sm:p-6 md:p-8 overflow-y-auto flex flex-col select-none gap-4 md:gap-6 text-[#E4E4E7] relative"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cg fill='%235b5e82' fill-opacity='0.08'%3E%3Cpath d='M10 10h2v2H10zm30 15h3v3h-3zm10 50h1v1h-1zm15-40h2v2h-2zm-5 80h1v1h-1zm40-20h2v2h-2zm25-30h3v3h-3zm5-30h1v1h-1zm-15 80h2v2h-2zm-25 20h1v1h-1zM5 85h2v2H5zm35 45h3v3h-3zm55 15h1v1h-1zm15-40h2v2h-2zm-5 40h1v1h-1zm30-90h2v2h-2zm25 30h3v3h-3zm-10 5h1v1h-1zM110 5h2v2h-2z'/%3E%3Ccircle cx='15' cy='135' r='1.5'/%3E%3Ccircle cx='85' cy='15' r='2'/%3E%3Ccircle cx='105' cy='115' r='1'/%3E%3Ccircle cx='145' cy='65' r='2.5'/%3E%3Cpath d='M25 80c-5 0-10 3-10 8s5 8 10 8 10-3 10-8-5-8-10-8zm0 14c-3 0-6-2-6-6s3-6 6-6 6 2 6 6-3 6-6 6zm75-50h6v4h-6zm15 3c2-2 4-5 1-8s-8 1-9 4l8 4zm16 47h2v5h-2zm-35 25h12v1H96zm5 12h2v4h-2zm-41-9c-2 4-5 6-7 4s-1-6 2-8 5 4 5 4zM24 35c3-3 8-1 8 4s-4 8-8 4-3-8 0-8zm96 45c0-10 8-18 18-18s18 8 18 18-8 18-18 18-18-8-18-18zm2 0c0 9 7 16 16 16s16-7 16-16-7-16-16-16-16 7-16 16z'/%3E%3C/g%3E%3C/svg%3E")`,
            backgroundRepeat: "repeat",
          }}
        >
          
          {/* Section title header */}
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.05]">
            <div>
              <h2 className="text-lg md:text-xl font-bold flex items-center gap-2">
                <span>دسته‌بندی:</span>
                <span className="text-indigo-400 bg-indigo-500/10 px-2.5 py-0.5 rounded-md border border-indigo-500/20 text-xs md:text-sm font-semibold">
                  {selectedGroup}
                </span>
              </h2>
              <p className="text-[10px] md:text-xs text-gray-500 mt-1">
                برای ویرایش جزئیات و تگ‌های هر ویدیو، روی کارت آن کلیک کنید.
              </p>
            </div>
            
            <div className="text-xs">
              <span className="bg-indigo-950/40 text-indigo-400 px-3 py-1 rounded-full border border-indigo-900/40 text-[11px] font-medium">
                {filteredCards.length} ویدیو
              </span>
            </div>
          </div>

          {/* Card workspace layout */}
          <div className="flex-1">
            <AnimatePresence>
              {filteredCards.length > 0 ? (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6">
                  {filteredCards.map((card) => (
                    <motion.div
                      key={card.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      onClick={() => handleOpenPlayerModal(card)}
                      className="bg-[#10111a] rounded-xl overflow-hidden border border-white/[0.06] hover:border-indigo-500/40 transition-all duration-300 group flex flex-col h-full flex-shrink-0 cursor-pointer hover:shadow-[0_0_25px_rgba(99,102,241,0.18)] hover:-translate-y-1 relative"
                    >
                      {/* Thumbnail frame view */}
                      <div className="relative aspect-video bg-black overflow-hidden border-b border-white/[0.04]">
                        <img
                          src={card.image_url}
                          alt={card.title}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                          loading="lazy"
                        />
                        
                        {/* Circle Direct External Play Link Overlay */}
                        <div className="absolute inset-0 bg-transparent group-hover:bg-black/60 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 duration-300">
                          <button
                            className="p-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full transition-transform hover:scale-110 shadow-lg flex items-center justify-center"
                            title="پخش و نمایش ویدیو"
                          >
                            <svg className="w-6 h-6 fill-current text-white ml-0.5" viewBox="0 0 24 24">
                              <path d="M8 5v14l11-7z" stroke="none" />
                            </svg>
                          </button>
                        </div>

                        {/* Top Group pill overlay */}
                        <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between pointer-events-none">
                          <span className="text-[9px] bg-black/85 backdrop-blur-md text-gray-300 border border-white/[0.08] px-2 py-0.5 rounded">
                            {card.group_name}
                          </span>

                          <div className="flex items-center gap-1.5 pointer-events-auto">
                            {/* Direct Card delete */}
                            <button
                              id={`btn-card-delete-${card.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleTriggerCardDelete(card.id);
                              }}
                              className="p-1.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 bg-black/90 hover:bg-rose-950 hover:text-rose-400 border border-white/[0.08] rounded-md transition-all cursor-pointer text-gray-400"
                              title="حذف ویدیو"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Done Indicator overlay (Visible if active) */}
                        {card.completed && (
                          <div className="absolute bottom-2 right-2 flex items-center gap-1 bg-emerald-500/90 text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-lg border border-emerald-400">
                            <CheckCircle2 className="w-3 h-3 text-white" />
                            <span>انجام شد</span>
                          </div>
                        )}
                      </div>

                      {/* Content details block */}
                      <div className="flex-1 p-3 md:p-4 flex flex-col gap-1.5 md:gap-2">
                        
                        {/* Header title */}
                        <h3 className="font-bold text-xs md:text-sm text-white group-hover:text-indigo-300 transition-colors truncate">
                          {card.title}
                        </h3>

                        {/* Parsed short URL domain with icon */}
                        <div className="flex items-center gap-1 text-[9px] md:text-[10px] text-gray-500 font-mono">
                          <Link2 className="w-3 h-3 mr-0.5 shrink-0 text-gray-600" />
                          <span className="truncate hover:text-gray-400">{getCleanDomain(card.video_url)}</span>
                        </div>

                        {/* Description block with domains with clean line clamps */}
                        <p className="text-[10px] md:text-[11px] text-gray-400 leading-relaxed font-normal flex-1 line-clamp-2 md:line-clamp-3 mt-0.5">
                          {renderParsedText(card.description)}
                        </p>

                        {/* Tag lists */}
                        {card.tags && card.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-auto pt-2 border-t border-white/[0.04]">
                            {card.tags.slice(0, 3).map((tag, tIdx) => (
                              <span
                                key={tIdx}
                                className="text-[8px] md:text-[9px] bg-white/[0.04] text-gray-400 px-1 md:px-1.5 py-0.5 rounded border border-transparent truncate max-w-[60px]"
                              >
                                #{tag}
                              </span>
                            ))}
                            {card.tags.length > 3 && (
                              <span className="text-[8px] text-gray-500 font-bold">+{card.tags.length - 3}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}

                  {/* Aesthetic Dotted Ghost Card Add Placeholder */}
                  <div
                    onClick={() => handleOpenAddModal()}
                    className="border border-dashed border-white/[0.08] hover:border-indigo-500/40 rounded-xl flex flex-col items-center justify-center min-h-[220px] gap-2.5 group cursor-pointer bg-white/[0.01] hover:bg-white/[0.02] transition-all"
                  >
                    <div className="w-10 h-10 rounded-full bg-white/[0.03] group-hover:bg-indigo-600/10 flex items-center justify-center text-gray-500 group-hover:text-indigo-400 transition-colors border border-white/[0.04]">
                      <Plus className="w-5 h-5 pointer-events-none stroke-[2.5]" />
                    </div>
                    <span className="text-[11px] font-semibold text-gray-500 group-hover:text-gray-300 transition-colors">افزودن کارت ویدیو جدید</span>
                  </div>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center justify-center py-20 bg-white/[0.01] border border-white/[0.05] border-dashed rounded-xl"
                >
                  <div className="p-4 bg-white/[0.03] rounded-full border border-white/[0.04] mb-4 text-gray-500">
                    <FolderOpen className="w-10 h-10 text-indigo-500" />
                  </div>
                  <h3 className="text-sm font-semibold text-gray-300">ویدیویی یافت نشد</h3>
                  <p className="text-xs text-gray-500 max-w-sm text-center mt-1 px-4 leading-relaxed">
                    هیچ کارتی در این دسته‌بندی ثبت مابین این فیلترها نیست. برای شروع اولین کارت ویدیویی را ثبت کنید.
                  </p>
                  <button
                    id="btn-empty-add-card"
                    onClick={() => handleOpenAddModal()}
                    className="flex items-center gap-2 mt-5 px-4 py-2 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white rounded-lg text-xs font-semibold border border-indigo-500/20 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>افزودن اولین کارت</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>

      {/* 4. MODAL: ADD NEW CARD */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              className="bg-[#0F0F14] border border-white/[0.08] w-full max-w-xl rounded-xl shadow-2xl p-6 text-right overflow-hidden text-[#E4E4E7]"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] mb-4">
                <div className="flex items-center gap-2">
                  <span className="p-1 px-1.5 bg-indigo-950/40 rounded text-[10px] font-mono text-indigo-400 border border-indigo-900/40 font-semibold">Alt + N</span>
                  <p className="text-sm font-black">سازماندهی کارت ویدیوی جدید</p>
                </div>
                <button
                  id="btn-add-modal-close"
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-1 rounded hover:bg-white/[0.04] text-gray-500 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Form Input elements */}
              <div className="space-y-4">
                
                {/* 1. Youtube URL */}
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 font-vazir">لینک ویدیو یا فوتیج (ترجیحاً یوتیوب)</label>
                  <input
                    type="url"
                    id="input-card-url"
                    value={newCardUrl}
                    onChange={(e) => setNewCardUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-left direction-ltr text-white font-mono focus:outline-none focus:shadow-[0_0_10px_rgba(99,102,241,0.15)]"
                  />
                </div>

                {/* Live Thumbnail Preview container */}
                {thumbnailPreview && (
                  <div className="relative aspect-video rounded-lg border border-white/[0.08] overflow-hidden bg-black max-w-[200px] mx-auto animate-fade-in shadow-md">
                    <img
                      src={thumbnailPreview}
                      alt="Thumbnail Preview"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute top-1.5 right-1.5 bg-black/80 px-1.5 py-0.5 rounded text-[8px] text-gray-400 font-mono">
                      کاور لود شده
                    </div>
                  </div>
                )}

                {/* 2. Title */}
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 font-vazir">نام ویدیو یا پروژه</label>
                  <input
                    type="text"
                    id="input-card-title"
                    value={newCardTitle}
                    onChange={(e) => setNewCardTitle(e.target.value)}
                    placeholder="مثال: ترنزیشن حرکتی ماتریکس..."
                    className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:shadow-[0_0_10px_rgba(99,102,241,0.15)]"
                  />
                </div>

                {/* 3. Description + @ helper */}
                <div>
                  <div className="flex justify-between items-center mb-1.5 font-vazir">
                    <label className="block text-xs font-semibold text-gray-400">توضیحات و یادداشت‌ها</label>
                    <span className="text-[10px] text-gray-500">لینک‌گذاری سریع با <code className="text-indigo-400 font-mono bg-indigo-950 px-1 rounded">@لینک</code></span>
                  </div>
                  <textarea
                    id="input-card-desc"
                    value={newCardDesc}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewCardDesc(val);
                      if (val.endsWith("@")) {
                        setMentionUrlInput("");
                        setMentionPopupType("add");
                        setIsMentionPopupOpen(true);
                      }
                    }}
                    rows={3}
                    placeholder="اطلاعات تکمیلی این ویدئو... درج لینک افکت صوتی از @https://soundbible.com"
                    className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-white placeholder-gray-600 leading-relaxed focus:outline-none focus:shadow-[0_0_10px_rgba(99,102,241,0.15)]"
                  />

                  {/* Animated Helper popover tooltip for typing @ link */}
                  <AnimatePresence>
                    {showAddLinkHelper && (
                      <motion.div
                        initial={{ opacity: 0, height: 0, y: -5 }}
                        animate={{ opacity: 1, height: "auto", y: 0 }}
                        exit={{ opacity: 0, height: 0, y: -5 }}
                        className="bg-indigo-950/80 text-indigo-300 border border-indigo-500/30 px-3 py-2 rounded mt-2 text-[10px] leading-relaxed flex items-center gap-1.5"
                      >
                        <span className="text-emerald-400 font-bold shrink-0">🔗</span>
                        <span>
                          آدرس مستقیم لینک وبسایت خود را بدون هیچ فاصله‌ای بلافاصله بعد از نویسه <code className="text-white bg-black px-1 py-0.5 rounded">@</code> بنویسید (مثال: <code className="text-emerald-400 bg-black px-1.5 py-0.5 rounded">@https://google.com</code>).
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Dropdown groups selection & tags */}
                <div className="grid grid-cols-2 gap-4 font-vazir">
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">دسته‌بندی (گروه)</label>
                    <select
                      id="select-card-group"
                      value={newCardGroup}
                      onChange={(e) => setNewCardGroup(e.target.value)}
                      className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-gray-300 focus:outline-none"
                    >
                      {groups.map((g, gi) => (
                        <option key={gi} value={g} className="bg-[#151515]">{g}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">هشتگ‌ها</label>
                    <input
                      type="text"
                      id="input-card-tags"
                      value={newCardTagsString}
                      onChange={(e) => setNewCardTagsString(e.target.value)}
                      placeholder="#پریمیر #افکت_صوتی"
                      className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-gray-300 placeholder-gray-600 focus:outline-none focus:shadow-[0_0_10px_rgba(99,102,241,0.15)]"
                    />
                  </div>
                </div>

              </div>

              {/* Modal controls actions footer */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.06] mt-6 font-vazir">
                <button
                  id="btn-add-modal-cancel"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 hover:bg-white/[0.04] text-gray-400 hover:text-white rounded text-xs font-semibold transition-colors cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  id="btn-add-modal-submit"
                  onClick={handleAddNewCard}
                  disabled={!newCardUrl.trim() || !newCardTitle.trim()}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-bold disabled:opacity-40 disabled:hover:bg-indigo-600 transition-colors shadow-lg cursor-pointer"
                >
                  افزودن و ذخیره
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. MODAL: EDIT CARD DETAILS (Includes Mark as Done toggle) */}
      <AnimatePresence>
        {editingCard && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              className="bg-[#0F0F14] border border-white/[0.08] w-full max-w-xl rounded-xl shadow-2xl p-6 text-right overflow-hidden text-[#E4E4E7]"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] mb-4">
                <div className="flex items-center gap-2">
                  <Edit className="w-4 h-4 text-indigo-400" />
                  <p className="text-sm font-black">ویرایش جزئیات کارت ویدیو</p>
                </div>
                <button
                  onClick={() => setEditingCard(null)}
                  className="p-1 rounded hover:bg-white/[0.04] text-gray-500 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Form Input elements for editing */}
              <div className="space-y-4">
                
                {/* Done status Toggle Switch button */}
                <div className="p-3 bg-white/[0.02] border border-white/[0.06] rounded-xl flex items-center justify-between font-vazir">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className={`w-5 h-5 ${editCardCompleted ? "text-emerald-500" : "text-gray-600"}`} />
                    <div>
                      <span className="text-xs font-bold block text-white">وضعیت کار: انجام شده</span>
                      <span className="text-[10px] text-gray-500 block">ویدیو در کارهای پروژه ادیتور تکمیل شده است.</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setEditCardCompleted(!editCardCompleted)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      editCardCompleted ? "bg-emerald-500" : "bg-white/[0.08]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        editCardCompleted ? "-translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {/* 1. Video URL */}
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 font-vazir">لینک آدرس ویدیو یا فوتیج</label>
                  <input
                    type="url"
                    value={editCardUrl}
                    onChange={(e) => setEditCardUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-left direction-ltr text-white font-mono focus:outline-none focus:shadow-[0_0_10px_rgba(99,102,241,0.15)]"
                  />
                </div>

                {/* Edit Live Thumbnail Preview */}
                {editThumbnailPreview && (
                  <div className="relative aspect-video rounded-lg border border-white/[0.08] overflow-hidden bg-black max-w-[200px] mx-auto animate-fade-in shadow-md">
                    <img
                      src={editThumbnailPreview}
                      alt="Edit Thumbnail Preview"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute top-1.5 right-1.5 bg-black/80 px-1.5 py-0.5 rounded text-[8px] text-gray-400 font-mono">
                      کاور ویدیو
                    </div>
                  </div>
                )}

                {/* 2. Title */}
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5 font-vazir">عنوان ویدیو</label>
                  <input
                    type="text"
                    value={editCardTitle}
                    onChange={(e) => setEditCardTitle(e.target.value)}
                    placeholder="عنوان پروژه..."
                    className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-white focus:outline-none focus:shadow-[0_0_10px_rgba(99,102,241,0.15)]"
                  />
                </div>

                {/* 3. Description + @ helper */}
                <div>
                  <div className="flex justify-between items-center mb-1.5 font-vazir">
                    <label className="block text-xs font-semibold text-gray-400">توضیحات و یادداشت‌ها</label>
                    <span className="text-[10px] text-gray-500">لینک‌گذاری سریع با <code className="text-indigo-400 font-mono bg-indigo-950 px-1 rounded">@لینک</code></span>
                  </div>
                  <textarea
                    value={editCardDesc}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditCardDesc(val);
                      if (val.endsWith("@")) {
                        setMentionUrlInput("");
                        setMentionPopupType("edit");
                        setIsMentionPopupOpen(true);
                      }
                    }}
                    rows={3}
                    placeholder="اطلاعات تکمیلی..."
                    className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-white leading-relaxed focus:outline-none focus:shadow-[0_0_10px_rgba(99,102,241,0.15)]"
                  />

                  {/* Animated Helper popover tooltip for typing @ link */}
                  <AnimatePresence>
                    {showEditLinkHelper && (
                      <motion.div
                        initial={{ opacity: 0, height: 0, y: -5 }}
                        animate={{ opacity: 1, height: "auto", y: 0 }}
                        exit={{ opacity: 0, height: 0, y: -5 }}
                        className="bg-indigo-950/80 text-indigo-300 border border-indigo-500/30 px-3 py-2 rounded mt-2 text-[10px] leading-relaxed flex items-center gap-1.5"
                      >
                        <span className="text-emerald-400 font-bold shrink-0">🔗</span>
                        <span>
                          آدرس مستقیم لینک وبسایت خود را بدون هیچ فاصله‌ای بلافاصله بعد از نویسه <code className="text-white bg-black px-1 py-0.5 rounded">@</code> بنویسید (مثال: <code className="text-emerald-400 bg-black px-1.5 py-0.5 rounded">@https://google.com</code>).
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Selection & tags */}
                <div className="grid grid-cols-2 gap-4 font-vazir">
                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">دسته‌بندی (گروه)</label>
                    <select
                      value={editCardGroup}
                      onChange={(e) => setEditCardGroup(e.target.value)}
                      className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-gray-300 focus:outline-none"
                    >
                      {groups.map((g, gi) => (
                        <option key={gi} value={g} className="bg-[#151515]">{g}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-400 mb-1.5">هشتگ‌ها</label>
                    <input
                      type="text"
                      value={editCardTagsString}
                      onChange={(e) => setEditCardTagsString(e.target.value)}
                      placeholder="#پریمیر #افکت"
                      className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-gray-300 placeholder-gray-600 focus:outline-none focus:shadow-[0_0_10px_rgba(99,102,241,0.15)]"
                    />
                  </div>
                </div>

              </div>

              {/* Modal controls actions footer */}
              <div className="flex items-center justify-between pt-4 border-t border-white/[0.06] mt-6 font-vazir">
                <button
                  onClick={() => handleTriggerCardDelete(editingCard.id)}
                  className="px-3 py-2 bg-rose-950/40 hover:bg-rose-900 border border-rose-900/30 text-rose-300 hover:text-white rounded text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف کردن این کارت</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEditingCard(null)}
                    className="px-4 py-2 hover:bg-white/[0.04] text-gray-400 hover:text-white rounded text-xs font-semibold transition-colors cursor-pointer"
                  >
                    انصراف
                  </button>
                  <button
                    onClick={handleSaveCardEdits}
                    disabled={!editCardUrl.trim() || !editCardTitle.trim()}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-bold disabled:opacity-40 disabled:hover:bg-indigo-600 transition-colors shadow-lg cursor-pointer"
                  >
                    اعمال تغییرات
                  </button>
                </div>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 6. MODAL: DELETE GROUP CONFIRMATION */}
      <AnimatePresence>
        {isDeleteGroupConfirmOpen && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              className="bg-[#0F0F14] border border-white/[0.08] w-full max-w-md rounded-xl shadow-2xl p-6 text-right"
            >
              <div className="flex items-center gap-3 text-rose-500 mb-3">
                <Trash2 className="w-5 h-5 shrink-0" />
                <h3 className="font-bold text-base">درخواست حذف دسته‌بندی</h3>
              </div>
              
              <p className="text-xs text-gray-400 leading-relaxed py-2 font-vazir">
                آیا مطمئن هستید که می‌خواهید دسته‌بندی <strong className="text-rose-400">« {groupToDelete} »</strong> را حذف کنید؟ 
                با این کار تمامی ویدیوها و کارت‌های ثبت شده در این گروه حذف خواهند شد.
              </p>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.06] mt-5 font-vazir">
                <button
                  id="btn-confirm-delete-group-cancel"
                  onClick={() => {
                    setIsDeleteGroupConfirmOpen(false);
                    setGroupToDelete(null);
                  }}
                  className="px-4 py-2 hover:bg-white/[0.04] text-gray-400 rounded text-xs font-medium cursor-pointer"
                >
                  لغو انصراف
                </button>
                <button
                  id="btn-confirm-delete-group-exec"
                  onClick={execDeleteGroup}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded text-xs font-bold cursor-pointer transition-colors"
                >
                  بله، حذف شود
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 7. MODAL: DELETE CARD CONFIRMATION */}
      <AnimatePresence>
        {isDeleteCardConfirmOpen && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              className="bg-[#0F0F14] border border-white/[0.08] w-full max-w-md rounded-xl shadow-2xl p-6 text-right"
            >
              <div className="flex items-center gap-3 text-rose-500 mb-3">
                <Trash2 className="w-5 h-5 shrink-0" />
                <h3 className="font-bold text-base">درخواست حذف کارت ویدیو</h3>
              </div>
              
              <p className="text-xs text-gray-400 leading-relaxed py-2 font-vazir">
                آیا مطمئن هستید که می‌خواهید این ویدیو را از سیستم حذف کنید؟ این عمل غیر قابل بازگشت است.
              </p>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.06] mt-5 font-vazir">
                <button
                  id="btn-confirm-delete-card-cancel"
                  onClick={() => {
                    setIsDeleteCardConfirmOpen(false);
                    setCardToDelete(null);
                  }}
                  className="px-4 py-2 hover:bg-white/[0.04] text-gray-400 rounded text-xs font-medium cursor-pointer"
                >
                  لغو
                </button>
                <button
                  id="btn-confirm-delete-card-exec"
                  onClick={execDeleteCard}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded text-xs font-bold cursor-pointer transition-colors"
                >
                  بله، حذف شود
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 8. QUICK @ LINK POPUP */}
      <AnimatePresence>
        {isMentionPopupOpen && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center z-[60] p-4 text-right">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.97, opacity: 0, y: 10 }}
              className="bg-[#11121d] border border-emerald-500/30 w-full max-w-md rounded-xl shadow-2xl p-6 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 left-0 h-[3px] bg-gradient-to-r from-emerald-500 to-indigo-600"></div>

              <div className="flex items-center gap-2 mb-3">
                <span className="text-xl">🔗</span>
                <h3 className="font-bold text-base text-emerald-400 font-vazir">درج سریع لینک وبسایت</h3>
              </div>

              <p className="text-[11px] text-gray-400 leading-relaxed font-vazir mb-4">
                لینک یا آدرس منبع مورد نظر خود را در فیلد زیر وارد کنید تا به صورت خودکار با پسوند <code className="text-emerald-400">@</code> به یادداشت‌های کارت اضافه شده و متمایز (سبز رنگ) گردد.
              </p>

              <div className="space-y-3 font-vazir">
                <div>
                  <label className="block text-[10px] text-gray-500 mb-1">آدرس لینک (URL)</label>
                  <input
                    type="text"
                    value={mentionUrlInput}
                    onChange={(e) => setMentionUrlInput(e.target.value)}
                    placeholder="https://example.com"
                    autoFocus
                    className="w-full bg-black/80 border border-emerald-500/20 focus:border-emerald-500 rounded p-2.5 text-xs text-left direction-ltr text-emerald-400 font-mono focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleConfirmMentionLink();
                      }
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/[0.06] mt-5 font-vazir">
                <button
                  onClick={() => {
                    setIsMentionPopupOpen(false);
                    setMentionPopupType(null);
                    setMentionUrlInput("");
                  }}
                  className="px-4 py-2 hover:bg-white/[0.04] text-gray-400 rounded text-xs font-medium cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  onClick={handleConfirmMentionLink}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-5555 text-white rounded text-xs font-bold cursor-pointer transition-colors"
                >
                  ثبت لینک سبز جدید
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 9. MODAL: INTERACTIVE VIDEO PLAYER POPUP */}
      <AnimatePresence>
        {activePlayerCard && (
          <div className="fixed inset-0 bg-black/95 backdrop-blur-md flex items-center justify-center z-50 p-4 text-right">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              className="bg-[#12131e] border border-white/[0.08] w-full max-w-3xl rounded-2xl shadow-3xl overflow-hidden text-right text-[#E4E4E7] flex flex-col max-h-[90vh]"
            >
              <div className="flex items-center justify-between p-4 border-b border-white/[0.06] bg-[#1a1b24]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse"></span>
                  <p className="text-sm font-black truncate max-w-[400px]">{activePlayerCard.title}</p>
                </div>
                <button
                  onClick={() => setActivePlayerCard(null)}
                  className="p-1 px-2 rounded bg-white/[0.05] hover:bg-white/[0.1] text-gray-400 hover:text-white transition-colors cursor-pointer text-xs flex items-center gap-1 font-vazir"
                >
                  <X className="w-4 h-4" />
                  <span>بستن پخش‌کننده</span>
                </button>
              </div>

              {/* Player Stage / Embed Iframe or high-contrast placeholder */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {(() => {
                  const videoId = getYouTubeVideoId(activePlayerCard.video_url);
                  if (videoId) {
                    return (
                      <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black border border-white/[0.06] shadow-2xl">
                        <iframe
                          src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
                          title={activePlayerCard.title}
                          className="absolute inset-0 w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                        ></iframe>
                      </div>
                    );
                  }
                  
                  // Standard local fallback image display for other sources
                  return (
                    <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-gradient-to-br from-indigo-950/40 to-black border border-white/[0.06] shadow-2xl flex flex-col items-center justify-center p-6 gap-3">
                      <img
                        src={activePlayerCard.image_url}
                        alt={activePlayerCard.title}
                        className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none blur-sm"
                        referrerPolicy="no-referrer"
                      />
                      <svg className="w-16 h-16 text-indigo-400 stroke-1 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-xs text-gray-300 font-vazir font-semibold relative z-10 text-center">این لینک مستقیماً قابل پخش نیست، می‌توانید مستقیم آن را بارگذاری کنید.</span>
                      <a
                        href={activePlayerCard.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-lg relative z-10"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>بازکردن لینک در تب جدید</span>
                      </a>
                    </div>
                  );
                })()}

                {/* Video Info Panel cards list details */}
                <div className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 space-y-3 font-vazir">
                  <div className="flex items-center justify-between text-xs border-b border-white/[0.04] pb-2.5 text-gray-400">
                    <span className="bg-white/[0.05] border border-white/[0.08] px-2.5 py-0.5 rounded text-gray-300 font-bold">{activePlayerCard.group_name}</span>
                    <span className="font-sans text-[10px] text-gray-500">{activePlayerCard.created_at ? new Date(activePlayerCard.created_at).toLocaleDateString("fa-IR") : ""}</span>
                  </div>

                  <p className="text-xs text-gray-300 leading-relaxed font-normal py-1">
                    {renderParsedText(activePlayerCard.description || "بدون توضیحات")}
                  </p>

                  {/* Complete tags listing */}
                  {activePlayerCard.tags && activePlayerCard.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/[0.04]">
                      {activePlayerCard.tags.map((tag, tIdx) => (
                        <span
                          key={tIdx}
                          className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded font-mono"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Open direct editor trigger control */}
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-1.5">
                    {activePlayerCard.completed && (
                      <span className="flex items-center gap-1 bg-emerald-500/15 text-emerald-400 text-[10px] border border-emerald-500/30 px-2.5 py-1 rounded-full font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>تکمیل شده</span>
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => {
                      const currentCard = activePlayerCard;
                      setActivePlayerCard(null);
                      handleOpenEditModal(currentCard);
                    }}
                    className="px-4 py-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-gray-200 hover:text-white rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1 font-vazir"
                  >
                    <Edit className="w-3.5 h-3.5 text-indigo-400" />
                    <span>ویرایش اطلاعات و وضعیت کار</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. MODAL: USER ACCOUNT MANAGEMENT */}
      <AnimatePresence>
        {isAccountModalOpen && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-50 p-4 font-vazir text-right text-[#E4E4E7]">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.97, opacity: 0 }}
              className="bg-[#0F0F14] border border-white/[0.08] w-full max-w-2xl rounded-xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
            >
              {/* Header block */}
              <div className="p-4 md:p-6 border-b border-white/[0.06] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <User className="w-5 h-5 text-indigo-400" />
                  <h3 className="text-sm md:text-base font-black text-white">مدیریت حساب کاربری و کاربران</h3>
                </div>
                <button
                  id="btn-account-modal-close"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="p-1 rounded hover:bg-white/[0.04] text-gray-500 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tab selector switcher (Show only if currentUser is admin) */}
              {currentUser?.is_admin && (
                <div className="flex border-b border-[#1A1A24] px-4 md:px-6 bg-[#09090d] shrink-0">
                  <button
                    onClick={() => setAccountActiveTab("profile")}
                    className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                      accountActiveTab === "profile"
                        ? "border-indigo-500 text-indigo-400 font-bold"
                        : "border-transparent text-gray-500 hover:text-gray-300"
                    }`}
                  >
                    <User className="w-4 h-4" />
                    <span>حساب کاربری من</span>
                  </button>
                  <button
                    onClick={() => {
                      setAccountActiveTab("admin");
                      fetchUsersFromSupabase();
                    }}
                    className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                      accountActiveTab === "admin"
                        ? "border-indigo-500 text-indigo-400 font-bold"
                        : "border-transparent text-gray-500 hover:text-gray-300"
                    }`}
                  >
                    <Shield className="w-4 h-4" />
                    <span>مدیریت کاربران دایرکتوری ({userList.length} نفر)</span>
                  </button>
                </div>
              )}

              {/* Main content viewport */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
                {(!currentUser?.is_admin || accountActiveTab === "profile") ? (
                  /* TAB 1: OWN PROFILE SETTINGS */
                  <form onSubmit={handleUpdateOwnProfile} className="space-y-4">
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-400 mb-1.5">نام کاربری (غیرقابل تغییر)</label>
                        <input
                          type="text"
                          disabled
                          value={currentUser?.username || ""}
                          className="w-full bg-white/[0.02] border border-white/[0.05] rounded p-2.5 text-xs text-left text-gray-500 font-mono focus:outline-none cursor-not-allowed opacity-50"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-400 mb-1.5">نام نمایشی جدید</label>
                        <input
                          type="text"
                          required
                          value={profileNewName}
                          onChange={(e) => setProfileNewName(e.target.value)}
                          placeholder="مثلاً: علی رضایی"
                          className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-400 mb-1.5">رمز عبور جدید (در صورت تمایل به تغییر)</label>
                        <input
                          type="password"
                          value={profileNewPassword}
                          onChange={(e) => setProfileNewPassword(e.target.value)}
                          placeholder="رمز عبور جدید خود را وارد کنید"
                          className="w-full bg-[#07070a] border border-white/[0.06] focus:border-indigo-500/60 rounded p-2.5 text-xs text-white focus:outline-none text-left direction-ltr font-mono"
                        />
                        <span className="text-[10px] text-gray-500 mt-1 block">اگر مایلید رمز عبور فعلی باقی بماند این فیلد را خالی رها کنید.</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-white/[0.06] mt-6">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="px-4 py-2 bg-transparent hover:bg-rose-950/20 text-rose-400 hover:text-rose-300 border border-rose-500/20 hover:border-rose-500/40 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <X className="w-3.5 h-3.5 text-rose-500" />
                        <span>خروج از حساب کاربری</span>
                      </button>

                      <button
                        type="submit"
                        className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-lg cursor-pointer font-vazir"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>بروزرسانی اطلاعات حساب</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  /* TAB 2: SYSTEM USER DIRECTORY (ADMIN ONLY) */
                  <div className="space-y-6">
                    {/* Add new user segment */}
                    <form onSubmit={handleCreateUser} className="bg-white/[0.02] border border-white/[0.06] rounded-xl p-4 space-y-4">
                      <p className="text-xs font-bold text-gray-300 border-b border-white/[0.04] pb-2">ایجاد کاربر جدید در سیستم</p>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">نام کاربری (لاتین)</label>
                          <input
                            type="text"
                            required
                            value={newUsername}
                            onChange={(e) => setNewUsername(e.target.value)}
                            placeholder="username"
                            className="w-full bg-[#07070a] border border-white/[0.06] rounded p-2 text-xs text-white text-left direction-ltr font-mono focus:outline-none focus:border-indigo-500/50"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">نام نمایشی (فارسی)</label>
                          <input
                            type="text"
                            required
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="علی محمدی"
                            className="w-full bg-[#07070a] border border-white/[0.06] rounded p-2 text-xs text-white focus:outline-none focus:border-indigo-500/50"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">رمز عبور</label>
                          <input
                            type="text"
                            required
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="••••••"
                            className="w-full bg-[#07070a] border border-white/[0.06] rounded p-2 text-xs text-white text-left direction-ltr font-mono focus:outline-none focus:border-indigo-500/50"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <label className="flex items-center gap-2 cursor-pointer text-xs select-none">
                          <input
                            type="checkbox"
                            checked={newIsAdmin}
                            onChange={(e) => setNewIsAdmin(e.target.checked)}
                            className="rounded border-white/[0.08] bg-[#07070a] text-indigo-600 focus:ring-indigo-500/30 w-3.5 h-3.5"
                          />
                          <span className="text-gray-400">پیش‌فرض به عنوان مدیر سیستم (Admin)</span>
                        </label>

                        <button
                          type="submit"
                          className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-bold transition-all shadow cursor-pointer"
                        >
                          ثبت و ایجاد کاربر
                        </button>
                      </div>
                    </form>

                    {/* Users list directory with status toggles */}
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-gray-400 px-1">لیست کلیه کاربران سیستم ({userList.length} نفر):</p>
                      
                      <div className="bleed-scrollbar overflow-y-auto max-h-[220px] space-y-2 pr-1.5">
                        {userList.map((usr, index) => {
                          const isSelf = usr.username === currentUser?.username;
                          return (
                            <div
                              key={usr.id || index}
                              className="bg-[#12131e] border border-white/[0.04] p-3 rounded-xl flex items-center justify-between text-xs transition-colors hover:bg-[#151624]"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center font-bold font-sans">
                                  {usr.name ? usr.name[0] : "کاربر"}
                                </div>
                                <div className="space-y-0.5">
                                  <p className="font-bold text-white flex items-center gap-1.5">
                                    <span>{usr.name}</span>
                                    {isSelf && (
                                      <span className="text-[9px] bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 px-1.5 py-0.2 rounded-full">شما</span>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-gray-500 font-mono">{usr.username}</p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 flex-shrink-0">
                                <span className={`text-[10px] px-2 py-0.5 rounded border hidden sm:inline-block ${
                                  usr.is_admin 
                                    ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/25" 
                                    : "bg-zinc-500/10 text-zinc-400 border-zinc-500/20"
                                }`}>
                                  {usr.is_admin ? "کامل (ادمین)" : "ادیتور کارهای ویدیو"}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => handleToggleUserSuspend(usr)}
                                  disabled={usr.username === "admin"}
                                  className={`px-2 py-1 rounded text-[10px] border transition-colors cursor-pointer disabled:opacity-20 disabled:cursor-not-allowed ${
                                    usr.is_suspended
                                      ? "bg-amber-950/40 text-amber-500 border-amber-500/30 hover:bg-amber-900/40"
                                      : "bg-emerald-950/40 text-emerald-400 border-emerald-500/20 hover:bg-emerald-900/40"
                                  }`}
                                >
                                  {usr.is_suspended ? "مسدود شده 🔒" : "فعال"}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(usr.id, usr.name, usr.username)}
                                  disabled={usr.username === "admin" || isSelf}
                                  className="p-1.5 bg-white/[0.02] hover:bg-rose-950 hover:text-rose-400 border border-white/[0.04] text-gray-500 rounded transition-colors cursor-pointer disabled:opacity-20 disabled:cursor-not-allowed"
                                  title="حذف کاربر"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </main>
  );
}
