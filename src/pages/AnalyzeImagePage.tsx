import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  FileWarning,
  GitCompareArrows,
  ImagePlus,
  Loader2,
  Save,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ImageAnalysis, PotentialMatch } from '@/src/types';
import { aiAssessmentApiService } from '@/src/services/api';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { formatBytes } from '@/src/utils/format';
import { generateId, generateSequentialCode } from '@/src/utils/id';
import {
  inspectSampleAssetUrl,
  inspectUploadedImage,
  validateImageFile,
  type ImageInspectionResult,
} from '@/src/utils/imageForensics';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card';
import { Input } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import { Textarea } from '@/src/components/ui/textarea';
import { AiAdvisoryBanner, PolicyBanner } from '@/src/components/common/PolicyBanner';
import { QualityGradeLabel } from '@/src/components/common/StatusText';

const SYNTHETIC_SAMPLES = [
  {
    label: 'Synthetic Specimen Alpha (District 04)',
    fileName: 'synthetic_specimen_alpha.jpg',
    url: '/src/assets/images/specimen_record_alpha_1795828273598.jpg',
  },
  {
    label: 'Synthetic Specimen Beta (District 07)',
    fileName: 'synthetic_specimen_beta.jpg',
    url: '/src/assets/images/specimen_record_beta_1795828273300.jpg',
  },
  {
    label: 'Synthetic Specimen Gamma (Low Light)',
    fileName: 'synthetic_specimen_gamma.jpg',
    url: '/src/assets/images/specimen_record_gamma_1795828274585.jpg',
  },
  {
    label: 'Synthetic Specimen Delta (Studio)',
    fileName: 'synthetic_specimen_delta.jpg',
    url: '/src/assets/images/specimen_record_delta_1795828275206.jpg',
  },
];

export function AnalyzeImagePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    analyses,
    cases,
    currentOperator,
    currentRole,
    can,
    saveAnalysis,
    screenAnalysisAgainstCollection,
    recordSecurityEvent,
  } = useWorkspace();

  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sampleChoice, setSampleChoice] = useState<{ fileName: string; url: string } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [caseId, setCaseId] = useState<string>('none');
  const [referenceNotes, setReferenceNotes] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [draftAnalysis, setDraftAnalysis] = useState<ImageAnalysis | null>(null);
  const [savedRecord, setSavedRecord] = useState<ImageAnalysis | null>(null);
  const [screeningMatches, setScreeningMatches] = useState<PotentialMatch[] | null>(null);

  if (!can('upload_images')) {
    return (
      <div className="space-y-4">
        <PolicyBanner />
        <Card>
          <CardHeader>
            <CardTitle>Image Intake Restricted</CardTitle>
            <CardDescription>
              Your active RBAC role ({currentRole}) does not permit image uploads or screening execution. Switch to Reviewer or higher in the header to test intake.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const handleFileSelection = async (file: File) => {
    setValidationError(null);
    setDraftAnalysis(null);
    setSavedRecord(null);
    setScreeningMatches(null);

    const check = await validateImageFile(file);
    if (!check.valid) {
      const msg = check.reason ?? 'File failed security validation.';
      setValidationError(msg);
      recordSecurityEvent({
        type: 'Upload Validation Block',
        severity: 'Warning',
        actorName: currentOperator.name,
        source: 'Analyze Image File Validator',
        message: `Blocked "${file.name}": ${msg}`,
      });
      toast.error(msg);
      return;
    }

    setSelectedFile(file);
    setSampleChoice(null);
    setFileName(file.name);
    const localUrl = URL.createObjectURL(file);
    setPreviewUrl(localUrl);
  };

  const handleLoadSample = async (sample: (typeof SYNTHETIC_SAMPLES)[number]) => {
    setValidationError(null);
    setDraftAnalysis(null);
    setSavedRecord(null);
    setScreeningMatches(null);
    setSelectedFile(null);
    setSampleChoice({ fileName: sample.fileName, url: sample.url });
    setFileName(sample.fileName);
    setPreviewUrl(sample.url);
  };

  const handleAnalyze = async () => {
    if (!selectedFile && !sampleChoice) {
      toast.error('Select an image file or load a synthetic specimen first.');
      return;
    }

    setIsAnalyzing(true);
    setScreeningMatches(null);
    try {
      const inspection: ImageInspectionResult = selectedFile
        ? await inspectUploadedImage(selectedFile)
        : await inspectSampleAssetUrl(sampleChoice!.url, sampleChoice!.fileName);

      const newId = generateId('ana');
      const aiAssessment = await aiAssessmentApiService.runAdvisoryAssessment({
        analysisId: newId,
        width: inspection.width,
        height: inspection.height,
        metadataStripped: inspection.metadataAvailability === 'Stripped / Unavailable',
      });

      const recordCode = generateSequentialCode(
        'ANL-2026',
        analyses.map((a) => a.recordCode),
        104,
      );
      const now = new Date().toISOString();

      const constructed: ImageAnalysis = {
        id: newId,
        recordCode,
        fileName,
        imageUrl: inspection.dataUrl,
        caseId: caseId === 'none' ? null : caseId,
        referenceNotes: referenceNotes.trim(),
        reviewerNotes: '',
        sha256Hash: inspection.sha256Hash,
        perceptualHash: inspection.perceptualHash,
        quality: inspection.quality,
        width: inspection.width,
        height: inspection.height,
        fileSizeBytes: inspection.fileSizeBytes,
        mimeType: inspection.mimeType,
        metadataAvailability: inspection.metadataAvailability,
        exifSummary: inspection.exifSummary,
        aiAssessment,
        integrityChecks: [
          {
            id: generateId('ic'),
            name: 'Magic-Byte Header Signature',
            status: 'Pass',
            detail: `Verified ${inspection.mimeType} container signature.`,
          },
          {
            id: generateId('ic'),
            name: 'EXIF / Header Availability',
            status:
              inspection.metadataAvailability === 'Present (EXIF/JFIF)' ? 'Pass' : 'Advisory',
            detail: `Detected: ${inspection.metadataAvailability}.`,
          },
          {
            id: generateId('ic'),
            name: 'Resolution & Contrast Baseline',
            status:
              inspection.quality === 'High' || inspection.quality === 'Acceptable'
                ? 'Pass'
                : 'Advisory',
            detail: `${inspection.width}×${inspection.height}px rated ${inspection.quality}.`,
          },
        ],
        findings:
          inspection.metadataAvailability === 'Stripped / Unavailable'
            ? [
                {
                  id: generateId('fnd'),
                  category: 'Metadata',
                  severity: 'Advisory',
                  summary: 'EXIF headers unavailable or stripped',
                  detail: 'Metadata stripping commonly occurs during web or messaging re-encoding.',
                },
              ]
            : [],
        timeline: [
          {
            id: generateId('tl'),
            timestamp: now,
            actorName: currentOperator.name,
            actorRole: currentRole,
            action: 'Offline Cryptographic & Visual Inspection',
            detail: `SHA-256 and perceptual dHash computed locally (${inspection.width}×${inspection.height}).`,
          },
        ],
        createdById: currentOperator.id,
        createdAt: now,
        updatedAt: now,
        syncState: 'pending',
      };

      setDraftAnalysis(constructed);
      setSavedRecord(null);
      toast.success(`Completed local analysis (${recordCode}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to inspect selected image.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveAnalysis = () => {
    if (!draftAnalysis) return;
    const saved = saveAnalysis({
      ...draftAnalysis,
      caseId: caseId === 'none' ? null : caseId,
      referenceNotes: referenceNotes.trim(),
    });
    setSavedRecord(saved);
    setDraftAnalysis(saved);
    toast.success(`Saved ${saved.recordCode} to local workspace.`);
  };

  const handleScreenCollection = () => {
    if (!draftAnalysis) return;
    const ensured = savedRecord ?? saveAnalysis(draftAnalysis);
    setSavedRecord(ensured);
    const flagged = screenAnalysisAgainstCollection(ensured);
    setScreeningMatches(flagged);
    if (flagged.length > 0) {
      toast.warning(`Flagged ${flagged.length} potential match(es) for human review.`);
    } else {
      toast.success('Screening complete: zero perceptual or hash matches above threshold.');
    }
  };

  return (
    <div className="space-y-4">
      <PolicyBanner />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Analyze Image</h1>
          <p className="text-xs text-muted-foreground">
            Compute SHA-256 &amp; perceptual hashes, inspect headers, and run advisory screening completely offline.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Left: Intake Dropzone & Context Fields */}
        <Card className="lg:col-span-5">
          <CardHeader className="py-3.5 px-4 border-b border-border">
            <CardTitle className="text-sm">1. Image Intake &amp; Metadata</CardTitle>
            <CardDescription className="text-xs">
              JPEG, PNG, or WebP up to 12 MB. Use only authorized or synthetic test data.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            {/* Drag & Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void handleFileSelection(dropped);
              }}
              className={`rounded-md border-2 border-dashed p-4 text-center transition-colors ${
                dragActive
                  ? 'border-primary bg-primary/5'
                  : 'border-border bg-muted/30 hover:border-input'
              }`}
            >
              {previewUrl ? (
                <div className="space-y-3">
                  <img
                    src={previewUrl}
                    alt={fileName || 'Candidate preview'}
                    referrerPolicy="no-referrer"
                    className="mx-auto h-48 w-48 rounded border border-border object-cover bg-card"
                  />
                  <div className="text-xs font-medium text-foreground truncate">{fileName}</div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Replace image
                  </Button>
                </div>
              ) : (
                <div className="py-4 space-y-2.5">
                  <Upload className="mx-auto h-7 w-7 text-muted-foreground" />
                  <div className="text-xs font-medium text-foreground">
                    Drag &amp; drop an image here, or pick a file
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Select Image File</span>
                  </Button>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileSelection(file);
                }}
              />
            </div>

            {validationError && (
              <div className="flex items-start gap-2 rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <FileWarning className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Quick Synthetic Specimen Picker */}
            <div className="space-y-1.5">
              <Label className="text-xs">Or Load Synthetic Calibration Specimen</Label>
              <Select
                onValueChange={(idxStr) => {
                  const item = SYNTHETIC_SAMPLES[Number.parseInt(idxStr, 10)];
                  if (item) void handleLoadSample(item);
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Choose synthetic test image..." />
                </SelectTrigger>
                <SelectContent>
                  {SYNTHETIC_SAMPLES.map((sample, idx) => (
                    <SelectItem key={sample.fileName} value={String(idx)}>
                      {sample.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Associate Case ID (Optional)</Label>
              <Select value={caseId} onValueChange={setCaseId}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="No case linked" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No case linked</SelectItem>
                  {cases.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.caseNumber} · {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ref-notes" className="text-xs">
                Reference Notes
              </Label>
              <Textarea
                id="ref-notes"
                value={referenceNotes}
                onChange={(e) => setReferenceNotes(e.target.value)}
                placeholder="Intake batch identifier, scanner unit, or provenance context..."
                rows={3}
                className="text-xs"
              />
            </div>

            <Button
              type="button"
              className="w-full"
              disabled={(!selectedFile && !sampleChoice) || isAnalyzing}
              onClick={() => void handleAnalyze()}
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Computing hashes &amp; advisory signals…</span>
                </>
              ) : (
                <span>Analyze</span>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Right: Deterministic Cryptographic, Technical & AI Advisory Results */}
        <Card className="lg:col-span-7">
          <CardHeader className="py-3.5 px-4 border-b border-border flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-sm">2. Technical Inspection &amp; Screening Results</CardTitle>
              <CardDescription className="text-xs">
                Offline-computed hashes, quality indicators, and probabilistic AI advisory status
              </CardDescription>
            </div>
            {savedRecord && (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                onClick={() => navigate(`/analyses/${savedRecord.id}`)}
              >
                Open Full Details →
              </Button>
            )}
          </CardHeader>

          <CardContent className="p-4 space-y-4">
            {!draftAnalysis ? (
              <div className="rounded border border-dashed border-border py-14 px-6 text-center text-xs text-muted-foreground">
                Select or drop an image on the left and click <span className="font-semibold text-foreground">Analyze</span> to compute SHA-256, perceptual dHash, dimension metrics, and advisory status.
              </div>
            ) : (
              <>
                <AiAdvisoryBanner />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border border-border rounded-md p-3.5 bg-muted/20">
                  <div>
                    <div className="text-[11px] text-muted-foreground">Record Code</div>
                    <div className="font-mono text-xs font-semibold text-foreground tabular-nums">
                      {draftAnalysis.recordCode}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Quality Assessment</div>
                    <QualityGradeLabel quality={draftAnalysis.quality} />
                  </div>
                  <div className="sm:col-span-2">
                    <div className="text-[11px] text-muted-foreground">SHA-256 Hash</div>
                    <div className="font-mono text-xs text-foreground break-all tabular-nums">
                      {draftAnalysis.sha256Hash}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Perceptual Hash (64-bit dHash)</div>
                    <div className="font-mono text-xs font-medium text-primary tabular-nums">
                      {draftAnalysis.perceptualHash}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Dimensions &amp; File Size</div>
                    <div className="font-mono text-xs text-foreground tabular-nums">
                      {draftAnalysis.width} × {draftAnalysis.height} px · {formatBytes(draftAnalysis.fileSizeBytes)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Metadata Availability</div>
                    <div className="text-xs font-medium text-foreground">
                      {draftAnalysis.metadataAvailability}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">AI Assessment Status (Advisory)</div>
                    <div className="text-xs font-medium text-foreground">
                      {draftAnalysis.aiAssessment.assessment} ({draftAnalysis.aiAssessment.confidence}% probabilistic)
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSaveAnalysis}
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{savedRecord ? 'Update Saved Analysis' : 'Save Analysis'}</span>
                  </Button>

                  <Button type="button" size="sm" onClick={handleScreenCollection}>
                    <GitCompareArrows className="h-3.5 w-3.5" />
                    <span>Screen Against Collection</span>
                  </Button>

                  {savedRecord && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/analyses/${savedRecord.id}`)}
                    >
                      View Analysis Details
                    </Button>
                  )}
                </div>

                {/* Screening Match Results */}
                {screeningMatches !== null && (
                  <div className="border-t border-border pt-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground">
                        Collection Screening Results
                      </span>
                      <span className="font-mono text-muted-foreground tabular-nums">
                        {screeningMatches.length} potential match(es)
                      </span>
                    </div>

                    {screeningMatches.length === 0 ? (
                      <div className="flex items-center gap-2 rounded border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          No exact or perceptual matches above 78% similarity threshold in local Reference Collection.
                        </span>
                      </div>
                    ) : (
                      <div className="divide-y divide-border rounded border border-border">
                        {screeningMatches.map((m) => (
                          <div
                            key={m.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-mono font-semibold text-foreground">
                                {m.matchCode}
                              </span>{' '}
                              <span className="text-muted-foreground">vs</span>{' '}
                              <span className="font-mono text-foreground">{m.referenceId}</span>
                              <div className="text-[11px] text-muted-foreground tabular-nums">
                                Similarity: {m.similarityScore}% · Distance: {m.hammingDistance} bits · {m.matchType}
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              onClick={() => navigate(`/review-queue?match=${encodeURIComponent(m.id)}`)}
                            >
                              Open in Review Queue
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
