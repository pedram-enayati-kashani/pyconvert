import React, { useCallback, useEffect, useRef, useState } from "react";

/**
 * PyConvert Image Converter
 *
 * Expected Django API contract (adjust endpoint/field names to your backend):
 * POST multipart/form-data:
 *   file: image file
 *   output_format: "webp" | "jpg" | "png" | "avif"
 *   quality: integer 1..100 (sent for lossy formats)
 *
 * Supported responses:
 *   1) Binary image response (image/webp, image/jpeg, image/png, image/avif)
 *   2) JSON: { "download_url": "...", "filename": "converted.webp" }
 *
 * Example:
 * <ImageConverter endpoint="/api/tools/image-converter/" />
 */

const DEFAULT_FORMATS = [
  { value: "webp", label: "WebP", description: "حجم کمتر برای وب", lossy: true },
  { value: "jpg", label: "JPG", description: "مناسب عکس‌های معمولی", lossy: true },
  { value: "png", label: "PNG", description: "پشتیبانی از شفافیت", lossy: false },
  { value: "avif", label: "AVIF", description: "فشرده‌سازی نسل جدید", lossy: true },
];

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp", "image/tiff", "image/avif"];

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "";
  if (bytes < 1024) return `${bytes} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} کیلوبایت`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} مگابایت`;
}

function getExtension(format) {
  return format === "jpg" ? "jpg" : format;
}

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : "";
}

function Icon({ name, className = "h-6 w-6" }) {
  const common = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  if (name === "upload") return <svg {...common}><path d="M12 16V4m0 0L7 9m5-5 5 5" /><path d="M20 16.5v2A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-2" /></svg>;
  if (name === "image") return <svg {...common}><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 20" /></svg>;
  if (name === "download") return <svg {...common}><path d="M12 4v11m0 0 4-4m-4 4-4-4" /><path d="M4 18v2h16v-2" /></svg>;
  if (name === "refresh") return <svg {...common}><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3" /></svg>;
  if (name === "x") return <svg {...common}><path d="m18 6-12 12M6 6l12 12" /></svg>;
  if (name === "check") return <svg {...common}><path d="m5 12 4 4L19 6" /></svg>;
  if (name === "alert") return <svg {...common}><path d="M12 9v4m0 4h.01" /><path d="M10.3 3.9 2.7 17a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>;
  return null;
}

export default function ImageConverter({
  endpoint = "/api/tools/image-converter/",
  formats = DEFAULT_FORMATS,
  maxFileSize = MAX_FILE_SIZE,
  csrfToken,
  onConverted,
}) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [outputFormat, setOutputFormat] = useState("webp");
  const [quality, setQuality] = useState(85);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const selectedFormat = formats.find((item) => item.value === outputFormat) || formats[0];
  const isLossy = Boolean(selectedFormat?.lossy);

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    return () => {
      if (result?.objectUrl) URL.revokeObjectURL(result.objectUrl);
    };
  }, [result]);

  const clearResult = () => {
    setResult((current) => {
      if (current?.objectUrl) URL.revokeObjectURL(current.objectUrl);
      return null;
    });
  };

  const acceptFile = (incomingFile) => {
    setError("");
    clearResult();

    if (!incomingFile) return;
    if (!incomingFile.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|bmp|tiff?|avif)$/i.test(incomingFile.name)) {
      setError("فایل انتخاب‌شده تصویر نیست. لطفاً یک فایل تصویری معتبر انتخاب کنید.");
      return;
    }
    if (incomingFile.size > maxFileSize) {
      setError(`حجم تصویر بیشتر از حد مجاز است. حداکثر حجم قابل قبول ${formatBytes(maxFileSize)} است.`);
      return;
    }
    setFile(incomingFile);
  };

  const handleInputChange = (event) => {
    acceptFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    acceptFile(event.dataTransfer.files?.[0]);
  };

  const removeFile = () => {
    setFile(null);
    setError("");
    setProgress(0);
    clearResult();
    if (inputRef.current) inputRef.current.value = "";
  };

  const convertImage = useCallback(async () => {
    if (!file || isProcessing) return;

    setError("");
    clearResult();
    setIsProcessing(true);
    setProgress(8);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("output_format", outputFormat);
    if (isLossy) formData.append("quality", String(quality));

    const token = csrfToken || getCookie("csrftoken");
    const headers = {};
    if (token) headers["X-CSRFToken"] = token;

    try {
      // Progress is indeterminate because fetch does not expose upload progress.
      setProgress(25);
      const response = await fetch(endpoint, {
        method: "POST",
        body: formData,
        headers,
        credentials: "same-origin",
      });

      setProgress(75);

      if (!response.ok) {
        let message = "تبدیل تصویر انجام نشد. لطفاً دوباره تلاش کنید.";
        try {
          const payload = await response.json();
          message = payload.detail || payload.error || payload.message || message;
        } catch {
          // The server may return a plain-text or empty error response.
        }
        throw new Error(message);
      }

      const contentType = response.headers.get("content-type") || "";
      let downloadUrl;
      let filename = `${file.name.replace(/\.[^.]+$/, "")}.${getExtension(outputFormat)}`;
      let objectUrl = "";

      if (contentType.includes("application/json")) {
        const payload = await response.json();
        if (!payload.download_url) {
          throw new Error("پاسخ سرور معتبر نیست؛ آدرس فایل خروجی دریافت نشد.");
        }
        downloadUrl = payload.download_url;
        filename = payload.filename || filename;
      } else {
        const blob = await response.blob();
        if (!blob.size) throw new Error("فایل خروجی خالی است.");
        objectUrl = URL.createObjectURL(blob);
        downloadUrl = objectUrl;
        const serverFilename = response.headers.get("Content-Disposition");
        const match = serverFilename?.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
        if (match) filename = decodeURIComponent(match[1] || match[2]);
      }

      const converted = { downloadUrl, filename, objectUrl };
      setResult(converted);
      setProgress(100);
      onConverted?.(converted);
    } catch (err) {
      setError(err.message || "خطای نامشخصی هنگام تبدیل تصویر رخ داد.");
      setProgress(0);
    } finally {
      setIsProcessing(false);
    }
  }, [file, isProcessing, outputFormat, isLossy, quality, endpoint, csrfToken, onConverted]);

  const downloadResult = () => {
    if (!result?.downloadUrl) return;
    const link = document.createElement("a");
    link.href = result.downloadUrl;
    link.download = result.filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="w-full" dir="rtl">
      {!file ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`group flex min-h-[270px] w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed px-5 py-10 text-center transition ${
            isDragging
              ? "border-violet-500 bg-violet-100/80"
              : "border-violet-200 bg-gradient-to-br from-violet-50/80 via-white to-blue-50/70 hover:border-violet-400 hover:bg-violet-50"
          }`}
        >
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-500 text-white shadow-[0_15px_45px_rgba(91,46,230,.25)] transition group-hover:-translate-y-1">
            <Icon name="upload" className="h-8 w-8" />
          </span>
          <span className="mt-5 text-lg font-black text-slate-900">تصویرت را اینجا رها کن</span>
          <span className="mt-2 text-sm leading-7 text-slate-500">یا برای انتخاب فایل از دستگاه کلیک کن</span>
          <span className="mt-5 rounded-full bg-white px-4 py-2 text-xs font-bold text-violet-700 shadow-sm">
            انتخاب تصویر
          </span>
          <span className="mt-4 text-[11px] text-slate-400">
            حداکثر حجم: {formatBytes(maxFileSize)} · فرمت‌های رایج تصویری
          </span>
        </button>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(240px,.8fr)]">
          <div className="min-w-0">
            <div className="relative flex min-h-[250px] items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-[linear-gradient(45deg,#f8fafc_25%,transparent_25%),linear-gradient(-45deg,#f8fafc_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f8fafc_75%),linear-gradient(-45deg,transparent_75%,#f8fafc_75%)] bg-[length:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0px] p-4">
              <img src={previewUrl} alt="پیش‌نمایش تصویر انتخاب‌شده" className="max-h-[320px] max-w-full rounded-lg object-contain shadow-sm" />
              <button
                type="button"
                onClick={removeFile}
                aria-label="حذف تصویر"
                className="absolute left-3 top-3 grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white/95 text-slate-500 shadow-sm transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-800">{file.name}</div>
                <div className="mt-1 text-xs text-slate-500">{formatBytes(file.size)}</div>
              </div>
              <button type="button" onClick={() => inputRef.current?.click()} className="text-xs font-bold text-violet-700 hover:text-violet-900">
                تغییر تصویر
              </button>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <label className="mb-3 block text-sm font-extrabold text-slate-800">فرمت خروجی را انتخاب کن</label>
              <div className="grid grid-cols-2 gap-2">
                {formats.map((format) => (
                  <button
                    key={format.value}
                    type="button"
                    onClick={() => { setOutputFormat(format.value); clearResult(); }}
                    className={`rounded-2xl border p-3 text-right transition ${
                      outputFormat === format.value
                        ? "border-violet-400 bg-violet-50 ring-2 ring-violet-100"
                        : "border-slate-200 bg-white hover:border-violet-200 hover:bg-violet-50/50"
                    }`}
                  >
                    <span className={`block text-sm font-black ${outputFormat === format.value ? "text-violet-700" : "text-slate-800"}`}>{format.label}</span>
                    <span className="mt-1 block text-[10px] leading-5 text-slate-500">{format.description}</span>
                  </button>
                ))}
              </div>
            </div>

            {isLossy && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="image-quality" className="text-sm font-extrabold text-slate-800">کیفیت خروجی</label>
                  <span className="rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-black text-violet-700">{quality}٪</span>
                </div>
                <input
                  id="image-quality"
                  type="range"
                  min="10"
                  max="100"
                  step="5"
                  value={quality}
                  onChange={(event) => { setQuality(Number(event.target.value)); clearResult(); }}
                  className="h-2 w-full cursor-pointer accent-violet-600"
                />
                <div className="mt-1 flex justify-between text-[10px] text-slate-400"><span>حجم کمتر</span><span>کیفیت بیشتر</span></div>
              </div>
            )}

            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs leading-6 text-blue-800">
              <strong>نکته:</strong> تبدیل به JPG شفافیت تصویر را حفظ نمی‌کند. برای حفظ پس‌زمینه شفاف، PNG یا WebP را انتخاب کن.
            </div>

            <button
              type="button"
              onClick={convertImage}
              disabled={isProcessing}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-blue-600 px-5 py-4 text-sm font-black text-white shadow-[0_15px_45px_rgba(91,46,230,.25)] transition hover:-translate-y-0.5 hover:shadow-[0_15px_45px_rgba(91,46,230,.35)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isProcessing ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  در حال تبدیل تصویر...
                </>
              ) : (
                <><Icon name="refresh" className="h-5 w-5" /> تبدیل به {selectedFormat?.label || outputFormat.toUpperCase()}</>
              )}
            </button>
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleInputChange}
        className="hidden"
      />

      {isProcessing && (
        <div className="mt-5 rounded-2xl border border-violet-100 bg-violet-50/60 p-4" aria-live="polite">
          <div className="mb-2 flex justify-between text-xs font-bold text-violet-800">
            <span>در حال پردازش تصویر در سرور</span><span>{progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-violet-100">
            <div className="h-full rounded-full bg-gradient-to-l from-violet-700 to-blue-500 transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">زمان پردازش به حجم تصویر و بار سرور بستگی دارد.</p>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-5 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm leading-7 text-rose-700">
          <Icon name="alert" className="mt-1 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-emerald-600 shadow-sm"><Icon name="check" /></span>
            <div>
              <div className="text-sm font-black text-emerald-900">تبدیل با موفقیت انجام شد</div>
              <div className="mt-1 max-w-[240px] truncate text-xs text-emerald-700">{result.filename}</div>
            </div>
          </div>
          <button type="button" onClick={downloadResult} className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-emerald-700">
            <Icon name="download" className="h-5 w-5" /> دانلود تصویر
          </button>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5"><Icon name="check" className="h-3.5 w-3.5 text-emerald-600" /> انتخاب فرمت دلخواه</span>
        <span className="flex items-center gap-1.5"><Icon name="check" className="h-3.5 w-3.5 text-emerald-600" /> پیش‌نمایش قبل از تبدیل</span>
        <span className="flex items-center gap-1.5"><Icon name="check" className="h-3.5 w-3.5 text-emerald-600" /> دانلود خروجی</span>
      </div>
    </div>
  );
}
