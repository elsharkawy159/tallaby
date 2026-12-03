---
title: Blog posts
description: Write a post for your store's blog, publish it now or schedule it, set how it shows on Google, and go back to an earlier version.
order: 50
group: Blog
updated: 2026-12-03
sources:
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/blog/post-editor.client.tsx
  - apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/blog/blog.lib.ts
  - packages/lib/src/cms/cms.server.ts
---

Every Tallaby store has a blog at `/blog`. You write posts in **Blog › Manage posts**, and each one is published on its own, without publishing the website.

## Write and publish a post

1. Open **Blog › Manage posts** and press **New post**.
2. Write the **Title**. Check the **Address**, which uses lowercase English letters, numbers and dashes, such as `summer-guide`.
3. Write a **Summary**. It shows on the post's card and in search results.
4. Write the **Article**, then choose a **Cover image** from the [media library](/content/media-library).
5. Add tags, an author and a [category](/content/blog-categories) if you want.
6. Choose the **Visibility**, then save.

| Visibility | What happens |
| --- | --- |
| **Draft** | Only you can see it |
| **Published** | It's on your store now |
| **Scheduled** | It goes live by itself at the time you choose |

## Where does a post show?

- On the blog page, with the tags and categories visitors can choose from.
- In the blog sections you add to your pages in the editor. They show your newest posts automatically.

Add a link to `/blog` in the [header or footer](/design/header-and-footer) so visitors find it.

## Show it on Google

Under **Search & sharing**, write the **SEO title** and **SEO description**, or leave them empty to use the post's title and summary. Turn off **Show in search engines** if you don't want the post on Google.

> [!TIP]
> Write a post that answers a question your customers ask, such as “How do I choose a shoe size?”, and link to your products in it.

## Go back to an earlier version

Every save keeps a version, and the newest 30 stay. Open the post, scroll to **Earlier versions**, press **Show versions**, then **Restore**. A deleted post can't be brought back.

## What next

- [Blog categories](/content/blog-categories)
- [SEO settings](/content/seo)
- [Show on Google](/content/show-on-google)
