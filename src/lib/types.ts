export type Source = { title: string; publisher?: string; url: string };

export type Profile = {
  removed_at?: string | null;
  id: string;
  full_name: string;
  slug: string | null;
  title: string | null;
  bio: string | null;
  avatar_url: string | null;
  twitter: string | null;
  linkedin: string | null;
  website?: string | null;
  role: "editor" | "writer";
};

export type Section = { slug: string; name: string; description: string | null; sort: number };
export type Company = { slug: string; name: string; description: string | null; website: string | null };

export type Status = "draft" | "submitted" | "published" | "archived";

export type Article = {
  id: string;
  slug: string;
  title: string;
  dek: string | null;
  body: string;
  cover_url: string | null;
  cover_caption: string | null;
  section_slug: string;
  author_id: string;
  status: Status;
  is_breaking: boolean;
  breaking_until: string | null;
  sources: Source[];
  seo_title: string | null;
  seo_description: string | null;
  read_minutes: number;
  editor_note: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  corrections: { at: string; note: string }[];
};

/** A writer's proposed changes to a live story */
export type Revision = Pick<Article, "title" | "dek" | "body" | "cover_url" | "cover_caption" | "sources" | "seo_title" | "seo_description" | "editor_note"> & {
  id: string;
  article_id: string;
  author_id: string;
  status: "draft" | "submitted";
  kind: "fix" | "correction";
  change_note: string | null;
  tags: string[];
  base_updated_at: string;
  created_at: string;
  updated_at: string;
};

export type ArticleCard = Pick<
  Article,
  "id" | "slug" | "title" | "dek" | "cover_url" | "section_slug" | "is_breaking" | "breaking_until" | "read_minutes" | "published_at"
> & {
  author: Pick<Profile, "full_name" | "slug" | "avatar_url"> | null;
  section: Pick<Section, "name" | "slug"> | null;
};
