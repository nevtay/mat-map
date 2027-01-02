/** Dims the app and shows a spinner while the image is being drawn. Fades in after a short delay so quick exports don't flash. */
export function ExportingOverlay() {
  return (
    <div
      role="status"
      aria-label="Preparing download"
      className="mm-delayed-fade absolute inset-0 z-[75] flex items-center justify-center bg-black/30"
    >
      <div className="rounded-full bg-base p-4 shadow-nm">
        <div
          aria-hidden="true"
          className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent"
        />
      </div>
    </div>
  );
}
