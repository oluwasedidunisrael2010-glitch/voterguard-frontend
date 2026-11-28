import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  Download,
  MoreHorizontal,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type { QualityGrade, ReferenceRecord, ReferenceStatus } from '@/src/types';
import { useDebounce } from '@/src/hooks/useDebounce';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { formatShortDate } from '@/src/utils/date';
import { exportJsonFile, exportRowsToCsv, formatBytes, truncateHash } from '@/src/utils/format';
import { generateSequentialCode } from '@/src/utils/id';
import { inspectUploadedImage, validateImageFile } from '@/src/utils/imageForensics';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/src/components/ui/table';
import { Textarea } from '@/src/components/ui/textarea';
import { PolicyBanner } from '@/src/components/common/PolicyBanner';
import { QualityGradeLabel, ReferenceStatusLabel } from '@/src/components/common/StatusText';

type SortKey = 'referenceId' | 'dateAdded' | 'quality' | 'status';

export function ReferenceCollectionPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const bulkFileInputRef = useRef<HTMLInputElement | null>(null);
  const singleFileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    references,
    can,
    addReferenceRecord,
    bulkImportReferences,
    updateReferenceStatus,
    deleteReferenceRecord,
    logAuditEvent,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReferenceStatus | 'all'>('all');
  const [qualityFilter, setQualityFilter] = useState<QualityGrade | 'all'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('dateAdded');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [addOpen, setAddOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newJurisdiction, setNewJurisdiction] = useState('DIST-04');
  const [newNotes, setNewNotes] = useState('');
  const [newFile, setNewFile] = useState<File | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    ref: ReferenceRecord;
    x: number;
    y: number;
  } | null>(null);

  const debouncedSearch = useDebounce(search, 150);

  useEffect(() => {
    if (searchParams.get('add') === '1' && can('manage_references')) {
      setAddOpen(true);
      setSearchParams({});
    }
  }, [searchParams, can, setSearchParams]);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [contextMenu]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = references.filter((ref) => {
      if (statusFilter !== 'all' && ref.status !== statusFilter) return false;
      if (qualityFilter !== 'all' && ref.quality !== qualityFilter) return false;
      if (q) {
        const hay = `${ref.referenceId} ${ref.label} ${ref.jurisdictionCode} ${ref.sha256Hash}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'referenceId') cmp = a.referenceId.localeCompare(b.referenceId);
      else if (sortKey === 'dateAdded') cmp = a.dateAdded.localeCompare(b.dateAdded);
      else if (sortKey === 'quality') cmp = a.quality.localeCompare(b.quality);
      else if (sortKey === 'status') cmp = a.status.localeCompare(b.status);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [references, debouncedSearch, statusFilter, qualityFilter, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleBulkExportCsv = () => {
    exportRowsToCsv(
      `voterguard-references-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Reference ID', 'Label', 'Jurisdiction', 'Date Added', 'Quality', 'Status', 'SHA256', 'pHash'],
      filtered.map((r) => [
        r.referenceId,
        r.label,
        r.jurisdictionCode,
        r.dateAdded,
        r.quality,
        r.status,
        r.sha256Hash,
        r.perceptualHash,
      ]),
    );
    logAuditEvent({
      category: 'Export',
      action: 'Reference Collection Exported (CSV)',
      targetRef: `REFS-${filtered.length}`,
      status: 'Success',
      detail: `Exported ${filtered.length} reference records.`,
    });
    toast.success(`Exported ${filtered.length} reference records to CSV.`);
  };

  const handleBulkExportJson = () => {
    exportJsonFile(`voterguard-references-${new Date().toISOString().slice(0, 10)}.json`, filtered);
    logAuditEvent({
      category: 'Export',
      action: 'Reference Collection Exported (JSON)',
      targetRef: `REFS-${filtered.length}`,
      status: 'Success',
      detail: `Exported ${filtered.length} reference records in JSON format.`,
    });
  };

  const handleBulkImportFiles = async (files: FileList) => {
    const validRecords: Array<
      Omit<ReferenceRecord, 'id' | 'dateAdded' | 'updatedAt' | 'syncState' | 'addedById'>
    > = [];
    const existingCodes = references.map((r) => r.referenceId);

    for (const file of Array.from(files)) {
      const check = await validateImageFile(file);
      if (!check.valid) continue;
      const insp = await inspectUploadedImage(file);
      const nextCode = generateSequentialCode('REF-BATCH', [...existingCodes, ...validRecords.map((v) => v.referenceId)], 4000);
      validRecords.push({
        referenceId: nextCode,
        label: file.name,
        jurisdictionCode: 'BATCH-IMPORT',
        imageUrl: insp.dataUrl,
        sha256Hash: insp.sha256Hash,
        perceptualHash: insp.perceptualHash,
        width: insp.width,
        height: insp.height,
        fileSizeBytes: insp.fileSizeBytes,
        quality: insp.quality,
        metadataAvailability: insp.metadataAvailability,
        status: 'Active',
        notes: 'Imported via Bulk Reference Import.',
      });
    }

    if (validRecords.length === 0) {
      toast.error('No valid JPEG/PNG/WebP images found in selection.');
      return;
    }
    const count = bulkImportReferences(validRecords);
    toast.success(`Imported ${count} reference image(s) locally.`);
  };

  const handleAddSingleReference = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) {
      toast.error('Enter a reference label.');
      return;
    }
    if (!newFile) {
      toast.error('Select an image file.');
      return;
    }
    const check = await validateImageFile(newFile);
    if (!check.valid) {
      toast.error(check.reason ?? 'Invalid image file.');
      return;
    }
    const insp = await inspectUploadedImage(newFile);
    const refId = generateSequentialCode(
      `REF-${newJurisdiction.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'GEN'}`,
      references.map((r) => r.referenceId),
      5000,
    );
    addReferenceRecord({
      referenceId: refId,
      label: newLabel.trim(),
      jurisdictionCode: newJurisdiction.trim() || 'GEN',
      imageUrl: insp.dataUrl,
      sha256Hash: insp.sha256Hash,
      perceptualHash: insp.perceptualHash,
      width: insp.width,
      height: insp.height,
      fileSizeBytes: insp.fileSizeBytes,
      quality: insp.quality,
      metadataAvailability: insp.metadataAvailability,
      status: 'Active',
      notes: newNotes.trim(),
    });
    setAddOpen(false);
    setNewLabel('');
    setNewNotes('');
    setNewFile(null);
    toast.success(`Added ${refId} to Reference Collection.`);
  };

  return (
    <div className="space-y-4">
      <PolicyBanner />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Reference Collection</h1>
          <p className="text-xs text-muted-foreground tabular-nums">
            {filtered.length} of {references.length} synthetic &amp; authorized baseline records · Right-click row for context menu
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {can('manage_references') && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => bulkFileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Bulk Import</span>
              </Button>
              <input
                ref={bulkFileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) void handleBulkImportFiles(e.target.files);
                }}
              />
            </>
          )}

          {can('export_reports') && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Download className="h-3.5 w-3.5" />
                  <span>Bulk Export</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleBulkExportCsv}>Export CSV</DropdownMenuItem>
                <DropdownMenuItem onClick={handleBulkExportJson}>Export JSON</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {can('manage_references') && (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>Add Reference</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Reference ID, label, district, or hash..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as ReferenceStatus | 'all')}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="Active">Active</SelectItem>
            <SelectItem value="Flagged for Review">Flagged for Review</SelectItem>
            <SelectItem value="Archived">Archived</SelectItem>
          </SelectContent>
        </Select>

        <Select value={qualityFilter} onValueChange={(v) => setQualityFilter(v as QualityGrade | 'all')}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="All quality grades" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Quality Grades</SelectItem>
            <SelectItem value="High">High</SelectItem>
            <SelectItem value="Acceptable">Acceptable</SelectItem>
            <SelectItem value="Low Quality">Low Quality</SelectItem>
            <SelectItem value="Degraded">Degraded</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Professional Data Grid */}
      <div className="rounded-md border border-border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-16">Thumbnail</TableHead>
              <TableHead className="min-w-[230px]">
                <button
                  type="button"
                  onClick={() => toggleSort('referenceId')}
                  className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground"
                >
                  <span>Reference ID</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead className="w-32">
                <button
                  type="button"
                  onClick={() => toggleSort('dateAdded')}
                  className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground"
                >
                  <span>Date Added</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead className="w-28">
                <button
                  type="button"
                  onClick={() => toggleSort('quality')}
                  className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground"
                >
                  <span>Quality</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead className="w-40">
                <button
                  type="button"
                  onClick={() => toggleSort('status')}
                  className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground"
                >
                  <span>Status</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead className="w-24 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((ref) => (
              <TableRow
                key={ref.id}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setContextMenu({ ref, x: e.clientX, y: e.clientY });
                }}
              >
                <TableCell>
                  <img
                    src={ref.imageUrl}
                    alt={ref.referenceId}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 rounded border border-border object-cover bg-muted"
                  />
                </TableCell>
                <TableCell>
                  <div className="font-mono text-xs font-semibold text-foreground tabular-nums">
                    {ref.referenceId}
                  </div>
                  <div className="text-xs text-muted-foreground truncate max-w-md">
                    {ref.label} · {ref.jurisdictionCode} · {formatBytes(ref.fileSizeBytes)}
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    SHA256: {truncateHash(ref.sha256Hash, 8, 6)} · pHash: {ref.perceptualHash}
                  </div>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                  {formatShortDate(ref.dateAdded)}
                </TableCell>
                <TableCell>
                  <QualityGradeLabel quality={ref.quality} />
                </TableCell>
                <TableCell>
                  <ReferenceStatusLabel status={ref.status} />
                </TableCell>
                <TableCell className="text-right">
                  {can('manage_references') ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => updateReferenceStatus(ref.id, 'Active')}>
                          Mark Active
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => updateReferenceStatus(ref.id, 'Flagged for Review')}
                        >
                          Flag for Review
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => updateReferenceStatus(ref.id, 'Archived')}>
                          Archive Record
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => deleteReferenceRecord(ref.id)}
                        >
                          Remove Record
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <span className="text-xs text-muted-foreground">View only</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Right-click Desktop Context Menu */}
      {contextMenu && (
        <div
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-48 rounded-md border border-border bg-popover p-1 text-xs shadow-lg"
        >
          <div className="px-2 py-1 font-mono text-[11px] text-muted-foreground border-b border-border mb-1">
            {contextMenu.ref.referenceId}
          </div>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(contextMenu.ref.sha256Hash);
              toast.success('Copied SHA-256 digest to clipboard.');
            }}
            className="w-full rounded px-2 py-1.5 text-left hover:bg-muted cursor-pointer"
          >
            Copy SHA-256 Hash
          </button>
          {can('manage_references') && (
            <>
              <button
                type="button"
                onClick={() => updateReferenceStatus(contextMenu.ref.id, 'Flagged for Review')}
                className="w-full rounded px-2 py-1.5 text-left hover:bg-muted cursor-pointer"
              >
                Flag for Review
              </button>
              <button
                type="button"
                onClick={() => updateReferenceStatus(contextMenu.ref.id, 'Active')}
                className="w-full rounded px-2 py-1.5 text-left hover:bg-muted cursor-pointer"
              >
                Set Active
              </button>
            </>
          )}
        </div>
      )}

      {/* Add Reference Modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Reference Image</DialogTitle>
            <DialogDescription>
              Use only authorized or synthetic test images. Hashes are computed locally.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddSingleReference} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="new-ref-label" className="text-xs">
                Record Label
              </Label>
              <Input
                id="new-ref-label"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="e.g. Synthetic Calibration Specimen E"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="new-ref-dist" className="text-xs">
                Jurisdiction / Batch Code
              </Label>
              <Input
                id="new-ref-dist"
                value={newJurisdiction}
                onChange={(e) => setNewJurisdiction(e.target.value)}
                placeholder="DIST-04"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Image File (JPEG/PNG/WebP)</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => singleFileInputRef.current?.click()}
                >
                  Choose File
                </Button>
                <span className="text-xs text-muted-foreground truncate">
                  {newFile ? newFile.name : 'No file chosen'}
                </span>
              </div>
              <input
                ref={singleFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => setNewFile(e.target.files?.[0] ?? null)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="new-ref-notes" className="text-xs">
                Notes
              </Label>
              <Textarea
                id="new-ref-notes"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                rows={2}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add to Collection</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
