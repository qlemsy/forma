export interface Post {
  id: string;
  title: string;
  desc: string;
  date: string;
  url?: string;
  code?: string;
  lang?: string;
  image?: string;
  github?: string;
  files?: { name: string; data: string }[];
  fileCount?: number;
}
