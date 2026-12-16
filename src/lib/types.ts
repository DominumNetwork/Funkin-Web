export interface Mod {
  id: string;
  title: string;
  description: string;
  uploaderId: string;
  uploaderName: string;
  embedUrl: string;
  htmlCode?: string;
  downloadUrl: string;
  coverImageUrl: string;
  backgroundImageUrl: string;
  screenshots: string[];
  createdAt: any;
  updatedAt: any;
  verified?: boolean;
  favorites?: number;
  likes?: number;
  dislikes?: number;
  plays?: number;
  favoritedBy?: string[];
  likedBy?: string[];
  dislikedBy?: string[];
}

export interface Role {
  id: string;
  name: string;
  color: string;
  permissions: string[];
  ownerOnly?: boolean;
}

export interface Warning {
  id: string;
  reason: string;
  timestamp: number;
}

export interface UserProfile {
  userId: string;
  username: string;
  avatarUrl: string;
  status: string;
  role?: string;
  aboutMe?: string;
  roles?: string[];
  permissions?: string[];
  displayRole?: string;
  warningsList?: Warning[];
  warnings?: number;
  unreadWarning?: string | null;
  unreadAlert?: string | null;
  banReason?: string;
  banUntil?: number;
  timeoutUntil?: number;
  connections?: string[];
  favoritedMods?: string[];
  emailVerified?: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface Comment {
  id: string;
  modId?: string;
  userId: string;
  username: string;
  avatarUrl: string;
  text: string;
  createdAt: any;
  replyToId?: string | null;
  editedAt?: any;
  reactions?: Record<string, string[]>;
}
