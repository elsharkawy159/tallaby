import { NextResponse, connection } from 'next/server'
import { and, db, products, eq, sql } from '@workspace/db'
import { getPublicUrl } from '@workspace/ui/lib/utils'
import { richTextToPlainText } from '@workspace/tiptap/plain-text'
import { BASE_URL, DEFAULT_CURRENCY } from '@/lib/constants'
import {
  escapeCsvField,
  formatMetaCatalogPrice,
  mapMetaCondition,
  META_CATALOG_CSV_HEADERS,
  resolvePrimaryImagePath,
} from '@/lib/meta/meta.catalog'
import { notAStoreCopy } from '@/lib/products/product-list.server'

/**
 * Dynamic Meta Product Catalog feed (CSV).
 * Catalog id = products.id (UUID) — must match Pixel/CAPI content_ids.
 * Links use Arabic (default locale) slugs: /products/{slug}
 */
export async function GET () {
  // Request-time only: reads no request data first, so it would otherwise be prerendered.
  await connection();
  try {
    if (!BASE_URL) {
      return NextResponse.json(
        { error: 'NEXT_PUBLIC_SITE_URL is not configured' },
        { status: 500 }
      )
    }

    const rows = await db.query.products.findMany({
      // Prices here read as EGP, so a seller selling in another currency stays out (F-61).
      where: and(
        eq(products.status, 'active'),
        sql`NOT EXISTS (SELECT 1 FROM stores st WHERE st.seller_id = ${products.sellerId} AND st.deleted_at IS NULL AND coalesce(st.settings->>'currency', 'EGP') <> 'EGP')`,
        // Cross-seller: a store copy (catalog split, "Copy to store") is never listed twice (F-87c, stores-separation.md §2.1.5).
        notAStoreCopy(),
      ),
      columns: {
        id: true,
        price: true,
        images: true,
        quantity: true,
        trackStock: true,
        condition: true,
      },
      with: {
        brand: {
          columns: { name: true },
        },
        productTranslations: {
          columns: {
            locale: true,
            title: true,
            description: true,
            slug: true,
          },
        },
      },
    })

    const lines: string[] = [META_CATALOG_CSV_HEADERS.join(',')]

    for (const product of rows) {
      const translation =
        product.productTranslations.find((t) => t.locale === 'ar') ||
        product.productTranslations.find((t) => t.locale === 'en') ||
        product.productTranslations[0]

      if (!translation?.slug || !translation.title) continue

      const price = formatMetaCatalogPrice(product.price, DEFAULT_CURRENCY)
      if (!price) continue

      const imagePath = resolvePrimaryImagePath(product.images)
      if (!imagePath) continue

      const imageLink = getPublicUrl(imagePath, 'products')
      if (!imageLink) continue

      const stock = Number(product.quantity ?? 0)
      const availability = product.trackStock === false || stock > 0 ? 'in stock' : 'out of stock'
      const description = (richTextToPlainText(translation.description) || translation.title)
        .replace(/\s+/g, ' ')
        .trim()
      const brand = product.brand?.name?.trim() || 'Tallaby'

      const fields = [
        product.id,
        translation.title.trim(),
        description,
        availability,
        mapMetaCondition(product.condition),
        price,
        `${BASE_URL}/products/${translation.slug}`,
        imageLink,
        brand,
      ]

      lines.push(fields.map((field) => escapeCsvField(String(field))).join(','))
    }

    const body = lines.join('\n')

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
      },
    })
  } catch (error) {
    console.error('Meta catalog feed error:', error)
    return NextResponse.json(
      { error: 'Failed to generate catalog feed' },
      { status: 500 }
    )
  }
}
