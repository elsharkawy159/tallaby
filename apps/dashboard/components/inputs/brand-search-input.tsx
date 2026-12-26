'use client'

import * as React from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { Check, ChevronsUpDown, LoaderCircle, Plus } from 'lucide-react'

import { cn } from '@workspace/ui/lib/utils'
import { Button } from '@workspace/ui/components/button'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@workspace/ui/components/command'
import {
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@workspace/ui/components/form'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@workspace/ui/components/popover'
import { searchBrands, createBrand } from '@/actions/brands'
import { useDebounce } from '@/hooks/use-debounce'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { FieldLabel } from '@/components/form/form-ui'

export interface BrandOption {
  id: string
  name: string
  slug: string
}

interface BrandSearchInputProps {
  name: string
  label?: string
  placeholder?: string
  disabled?: boolean
  className?: string
  selectedBrands?: BrandOption[]
  /** Muted note at the end of the label, e.g. "Optional". */
  labelNote?: string
}

export function BrandSearchInput({
  name,
  label,
  placeholder,
  disabled = false,
  className,
  selectedBrands = [],
  labelNote,
}: BrandSearchInputProps) {
  const form = useFormContext()
  const tToast = useTranslations('toast')
  const t = useTranslations('inputs.brand')
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [results, setResults] = React.useState<BrandOption[]>([])
  const [isSearching, setIsSearching] = React.useState(false)
  const [isCreating, setIsCreating] = React.useState(false)
  const [cachedSelected, setCachedSelected] = React.useState<BrandOption | null>(null)
  const debouncedQuery = useDebounce(query, 300)

  const searchBrandsEffect = React.useCallback(async (q: string) => {
    if (!q || q.length < 2) {
      setResults([])
      return
    }
    setIsSearching(true)
    try {
      const res = await searchBrands(q)
      if (res.success && res.data) {
        setResults(res.data as BrandOption[])
      } else {
        setResults([])
      }
    } catch {
      setResults([])
    } finally {
      setIsSearching(false)
    }
  }, [])

  React.useEffect(() => {
    searchBrandsEffect(debouncedQuery)
  }, [debouncedQuery, searchBrandsEffect])

  const selectedId = form.watch(name)
  const selectedBrand = React.useMemo(() => {
    if (!selectedId) return null
    if (cachedSelected?.id === selectedId) return cachedSelected
    const fromResults = results.find((b) => b.id === selectedId)
    if (fromResults) return fromResults
    const fromInitial = selectedBrands.find((b) => b.id === selectedId)
    return fromInitial || null
  }, [selectedId, cachedSelected, results, selectedBrands])

  React.useEffect(() => {
    if (!selectedId) setCachedSelected(null)
  }, [selectedId])

  const handleSelect = (brand: BrandOption) => {
    setCachedSelected(brand)
    form.setValue(name, brand.id, { shouldDirty: true, shouldValidate: true })
    setOpen(false)
    setQuery('')
  }

  const handleAddNew = async () => {
    const nameToAdd = query.trim()
    if (!nameToAdd) return

    setIsCreating(true)
    try {
      const res = await createBrand(nameToAdd)
      if (res.success && res.data) {
        const newBrand = res.data as BrandOption
        setCachedSelected(newBrand)
        form.setValue(name, newBrand.id, { shouldDirty: true, shouldValidate: true })
        setOpen(false)
        setQuery('')
        toast.success(tToast('brandCreatedAndSelected', { name: newBrand.name }))
      } else {
        toast.error(res.error || tToast('failedToCreateBrand'))
      }
    } catch {
      toast.error(tToast('failedToCreateBrand'))
    } finally {
      setIsCreating(false)
    }
  }

  const showAddButton =
    debouncedQuery.length >= 2 &&
    !isSearching &&
    results.length === 0 &&
    debouncedQuery.trim().length > 0

  return (
    <FormField
      control={form.control}
      name={name}
      render={() => (
        <FormItem className={cn('gap-1.5', className)}>
          <FieldLabel note={labelNote}>{label ?? t('label')}</FieldLabel>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <FormControl>
                <Button
                  type="button"
                  variant="outline"
                  role="combobox"
                  disabled={disabled}
                  className={cn(
                    'justify-between gap-2 ps-3.5 pe-3 w-full truncate rounded-[10px] border-input bg-card h-(--s-h-lg) shadow-none hover:bg-card hover:border-faint transition-[border-color,box-shadow] text-foreground font-normal rtl:flex-row data-[state=open]:border-primary data-[state=open]:ring-[3px] data-[state=open]:ring-primary/20',
                    !selectedBrand && 'text-muted-foreground'
                  )}
                >
                  <span className="truncate">
                    {selectedBrand ? selectedBrand.name : (placeholder ?? t('placeholder'))}
                  </span>
                  <ChevronsUpDown className="size-4 shrink-0 text-faint" />
                </Button>
              </FormControl>
            </PopoverTrigger>
            <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
              <Command shouldFilter={false}>
                <CommandInput
                  placeholder={t('searchPlaceholder')}
                  value={query}
                  onValueChange={setQuery}
                />
                <CommandList>
                  {isSearching && (
                    <div className="flex items-center justify-center py-6">
                      <LoaderCircle className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  )}
                  {!isSearching && query.length < 2 && (
                    <div className="py-6 text-center text-sm text-muted-foreground">
                      {t('minChars')}
                    </div>
                  )}
                  {!isSearching && query.length >= 2 && results.length === 0 && !showAddButton && (
                    <CommandEmpty>{t('empty')}</CommandEmpty>
                  )}
                  {!isSearching &&
                    results.map((brand) => (
                      <CommandItem
                        key={brand.id}
                        value={brand.id}
                        onSelect={() => handleSelect(brand)}
                        className="cursor-pointer"
                      >
                        <Check
                          className={cn(
                            'me-2 h-4 w-4',
                            selectedId === brand.id ? 'opacity-100' : 'opacity-0'
                          )}
                        />
                        {brand.name}
                      </CommandItem>
                    ))}
                  {showAddButton && (
                    <div className="border-t p-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={handleAddNew}
                        disabled={isCreating}
                      >
                        {isCreating ? (
                          <LoaderCircle className="me-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Plus className="h-4 w-4" />
                        )}
                        {t('addNew', { name: query.trim() })}
                      </Button>
                    </div>
                  )}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
