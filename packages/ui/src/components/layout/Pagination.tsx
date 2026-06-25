import { PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious, Pagination as PaginationPrimitive } from '@lonestone/ui/components/primitives/pagination'
import { useMemo } from 'react'

interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  nextLabel?: string
  previousLabel?: string
  className?: string
}

function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  nextLabel,
  previousLabel = 'Previous',
  className,
}: PaginationProps) {
  const isFirstPage = currentPage === 1
  const isLastPage = currentPage === totalPages

  const displayedPages = useMemo(() => {
    if (totalPages <= 3) {
      return Array.from({ length: totalPages }, (_, index) => index + 1)
    }

    return [currentPage - 1, currentPage, currentPage + 1].filter(page => page > 0 && page <= totalPages)
  }, [totalPages, currentPage])

  const displayBeforeEllipsis = useMemo(() => {
    return currentPage > 3
  }, [currentPage])
  const displayAfterEllipsis = useMemo(() => {
    return currentPage < totalPages - 2
  }, [currentPage, totalPages])

  return (
    <div className={className}>
      <PaginationPrimitive>
        <PaginationContent>
          {!isFirstPage && (
            <PaginationItem>
              <PaginationPrevious onClick={() => onPageChange(currentPage - 1)} label={previousLabel} />
            </PaginationItem>
          )}
          {displayBeforeEllipsis && (
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          )}
          {displayedPages.map(page => (
            <PaginationItem key={page}>
              <PaginationLink isActive={page === currentPage} onClick={() => onPageChange(page)}>{page}</PaginationLink>
            </PaginationItem>
          ))}
          {displayAfterEllipsis && (
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          )}
          {!isLastPage && (
            <PaginationItem>
              <PaginationNext onClick={() => onPageChange(currentPage + 1)} label={nextLabel} />
            </PaginationItem>
          )}
        </PaginationContent>
      </PaginationPrimitive>
    </div>
  )
}

export default Pagination
