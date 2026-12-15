import type { SectionInstance } from "@workspace/store-sections";

/** A Liquid section as stores keep it: a section root holding one `code` element (`liquidSection()` in store-sections). */
export function liquidFixture(id = "liq"): SectionInstance {
  return {
    id,
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [
      {
        id: `section-${id}`,
        type: "section",
        props: {},
        style: { paddingTop: 0, paddingBottom: 0 },
        children: [
          {
            id: `code-${id}`,
            type: "code",
            props: {
              apiVersion: 1,
              source: '<section class="t"><h2>{{ section.settings.heading }}</h2>{% for block in section.blocks %}<p>{{ block.settings.text }}</p>{% endfor %}{% store_element \'form\' %}</section>',
              css: ".t { padding: 24px; }",
              schema: {
                name: { ar: "آراء العملاء", en: "Reviews" },
                settings: [
                  { type: "text", id: "heading", label: { ar: "العنوان", en: "Heading" }, default: { ar: "ماذا يقولون", en: "What they say" } },
                  { type: "header", content: { ar: "الشكل", en: "Look" } },
                  {
                    type: "select",
                    id: "layout",
                    label: { ar: "الترتيب", en: "Layout" },
                    default: "cards",
                    options: [
                      { value: "cards", label: { ar: "بطاقات", en: "Cards" } },
                      { value: "quote", label: { ar: "اقتباس", en: "Quote" } },
                    ],
                  },
                  { type: "checkbox", id: "show_stars", label: { ar: "إظهار النجوم", en: "Show stars" }, default: true },
                  { type: "range", id: "columns", label: { ar: "عدد الأعمدة", en: "Columns" }, min: 1, max: 4, default: 3 },
                ],
                blocks: [{ type: "review", name: { ar: "رأي", en: "Review" }, settings: [{ type: "textarea", id: "text", label: { ar: "النص", en: "Text" } }] }],
                max_blocks: 6,
              },
              settings: {},
              blocks: [{ id: "review-1", type: "review", settings: { text: { ar: "رائع", en: "Great" } } }],
            },
            children: [],
          },
        ],
      },
    ],
  } as SectionInstance;
}
