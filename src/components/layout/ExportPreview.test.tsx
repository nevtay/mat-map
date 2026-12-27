import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ExportPreview } from './ExportPreview';

beforeAll(() => {
  // jsdom doesn't implement object URLs; the preview only needs a string back.
  URL.createObjectURL = jest.fn(() => 'blob:preview');
  URL.revokeObjectURL = jest.fn();
});

describe('ExportPreview', () => {
  it('shows the exported image so it can be checked before downloading', () => {
    const { unmount } = render(
      <ExportPreview
        blob={new Blob(['png'], { type: 'image/png' })}
        name="Closed guard"
        onDownload={() => {}}
        onDownloadJson={() => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole('img', { name: 'Preview of Closed guard' })).toHaveAttribute('src', 'blob:preview');
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
  });

  it('explains why there is no image, disables PNG and keeps JSON working', async () => {
    const onDownload = jest.fn();
    const onDownloadJson = jest.fn();
    render(
      <ExportPreview
        blob={null}
        error="This map spreads too far to export as one image."
        name="Closed guard"
        onDownload={onDownload}
        onDownloadJson={onDownloadJson}
        onClose={() => {}}
      />,
    );
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('This map spreads too far to export as one image. You can still download the JSON file.');

    expect(screen.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Download PNG' }));
    expect(onDownload).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Download JSON' }));
    expect(onDownloadJson).toHaveBeenCalledTimes(1);
  });

  it('offers PNG and JSON downloads, each calling its own handler', async () => {
    const onDownload = jest.fn();
    const onDownloadJson = jest.fn();
    render(
      <ExportPreview
        blob={new Blob(['png'], { type: 'image/png' })}
        name="Closed guard"
        onDownload={onDownload}
        onDownloadJson={onDownloadJson}
        onClose={() => {}}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Download PNG' }));
    expect(onDownload).toHaveBeenCalledTimes(1);
    expect(onDownloadJson).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Download JSON' }));
    expect(onDownloadJson).toHaveBeenCalledTimes(1);
    expect(onDownload).toHaveBeenCalledTimes(1);
  });
});
