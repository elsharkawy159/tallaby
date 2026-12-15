/**
 * The blog category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/blog.md`): nine tree designs of `designs/blog/`
 * as presets of the `blog-posts` kit section. Entry ids are the design ids.
 *
 * Every look shows the store's own published posts (an `article_list` with
 * `source: newest`); the only copy is the heading and the links. With no post
 * the section draws nothing. `blog-tabbed` is dropped: its topic chips looked
 * like filters but all led to the same page (topic links stay as blocks).
 */
import { blogPosts } from "../../sections/blog-posts";
import { bi } from "../../snippets/i18n";
import type { KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

const posts = (limit: number) => ({ source: "newest", limit });

/** The section's defaults spelled out, so each entry reads as the whole look. */
const BASE: KitSettings = {
  layout: "cards", columns: 3, tone: "page", align: "start", show_date: true, show_excerpt: true,
  button: bi("كل المقالات", "All articles"), link: "/blog",
};

const BLOG_WORDS = ["blog", "posts", "articles", "journal", "مدونة", "مقالات", "المدونة", "بلوج"];
const words = (...more: string[]): readonly string[] => [...BLOG_WORDS, ...more];

const entry = (id: string, name: [string, string], settings: KitSettings, keywords: readonly string[]): LibraryEntry => ({
  id, category: "blog", kit: "blog-posts", name: bi(...name), make: () => blogPosts(), settings: { ...BASE, ...settings }, keywords,
});

export const BLOG_ENTRIES: readonly LibraryEntry[] = [
  entry("blog-classic", ["مدونة كلاسيك", "Classic blog"],
    { posts: posts(3), heading: bi("من المدونة", "From the blog") },
    words("classic", "cards", "كلاسيك", "كروت")),
  entry("blog-lead", ["مقال مميز وقائمة", "Lead and list"],
    { layout: "lead", posts: posts(4), heading: bi("أحدث المقالات", "Latest articles") },
    words("lead", "featured", "list", "مقال مميز", "قائمة")),
  entry("blog-index", ["عناوين فقط", "Headline index"],
    { layout: "list", posts: posts(6), show_excerpt: false, heading: bi("اقرأ معنا", "Read with us") },
    words("index", "headlines", "no images", "عناوين", "بدون صور")),
  entry("blog-tiles", ["صور بعناوين", "Cover tiles"],
    { layout: "tiles", columns: 4, posts: posts(4), heading: bi("قصص ومقالات", "Stories and articles") },
    words("tiles", "covers", "stories", "صور", "حكايات")),
  entry("blog-feature", ["مقال واحد", "Single feature"],
    { layout: "feature", posts: posts(1), button: bi("", ""), eyebrow: bi("من المدونة", "From the blog"), read: bi("اقرأ المقال", "Read the article") },
    words("feature", "single", "newest post", "guide", "مقال واحد", "أحدث مقال")),
  entry("blog-dated", ["قائمة بالتاريخ", "Dated list"],
    { layout: "list", tone: "shelf", posts: posts(5), show_excerpt: false, eyebrow: bi("المدونة", "Journal"), heading: bi("أحدث المقالات", "Latest articles") },
    words("dated", "list", "news", "minimal", "تاريخ", "أخبار")),
  entry("blog-bento", ["بينتو مقالات", "Post bento"],
    { layout: "bento", posts: posts(3), show_excerpt: false, eyebrow: bi("المدونة", "Journal"), heading: bi("اقرأ قبل أن تشتري", "Read before you buy"), panel_heading: bi("مقالات وأدلة للتسوق", "Articles and shopping guides") },
    words("bento", "magazine", "tiles", "بينتو", "مجلة")),
  entry("blog-rail", ["شريط حكايات", "Story rail"],
    { layout: "rail", columns: 4, posts: posts(4), heading: bi("من المدونة", "From the blog") },
    words("rail", "stories", "covers", "شريط", "حكايات")),
  entry("blog-headline", ["عنوان كبير", "Big headline"],
    { layout: "headline", posts: posts(1), button: bi("", ""), read: bi("اقرأ المقال", "Read the article") },
    words("headline", "editorial", "long read", "عنوان كبير", "مقال طويل")),
];
