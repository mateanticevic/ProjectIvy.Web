import React, { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { useDropzone } from 'react-dropzone';
import moment from 'moment';
import { filesize } from 'filesize';
import { components } from 'types/ivy-types';
import api from 'api/main';
import { FileDropzone } from 'components';
import { getFilesFromEvent } from 'utils/dropzone-helper';

export type SalaryFile = components['schemas']['SalaryFile'];

interface Upload extends SalaryFile {
    original: string;
    id: string;
    name: string;
}

export function FileLink({ file }: { file: SalaryFile }) {
    if (!file.id) return null;
    return <a className="d-block text-break" href={`${import.meta.env.VITE_API_URL}/file/${encodeURIComponent(file.id)}`} target="_blank" rel="noopener noreferrer">{file.name || file.id}</a>;
}

function FileDetails({ file }: { file: SalaryFile }) {
    const details = [
        file.type?.name || file.type?.mimeType || file.type?.id,
        file.size != null && filesize(file.size),
        file.created && moment(file.created).format('D MMM YYYY, HH:mm')
    ].filter(Boolean);

    return (
        <div className="mt-2">
            <FileLink file={file} />
            <div className="small text-body-secondary">{details.join(' · ')}</div>
        </div>
    );
}

interface Props {
    files?: SalaryFile[] | null;
    salaryId: string;
    saving: boolean;
    onPending: (pending: boolean) => void;
    onLinked: (file: SalaryFile) => void;
}

export default function SalaryFiles({ files, salaryId, saving, onPending, onLinked }: Props) {
    const [uploads, setUploads] = useState<Upload[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const dropzone = useDropzone({
        getFilesFromEvent, noClick: true, noKeyboard: true, disabled: busy || saving,
        onDrop: async files => {
            if (!files.length) return;
            onPending(true);
            setBusy(true);
            setError('');
            const results = await Promise.allSettled(files.map(async file => ({
                id: await api.file.post(file), original: file.name, name: file.name,
                size: file.size, type: { mimeType: file.type }, created: new Date().toISOString()
            })));
            const added = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
            const failed = files.filter((_, index) => results[index].status === 'rejected');
            if (failed.length) setError(`Could not upload ${failed.map(file => file.name).join(', ')}. Please try again.`);
            setUploads([...uploads, ...added]);
            onPending(uploads.length + added.length > 0);
            setBusy(false);
        }
    });

    const finish = async (upload: Upload, action: 'link' | 'discard') => {
        const { id, name } = upload;
        setBusy(true);
        setError('');
        try {
            if (action === 'link') {
                const file = { ...upload, name: name.trim() };
                await api.salary.linkFile(salaryId, id, { name: file.name });
                onLinked(file);
                // Linking returns no body. Keep local metadata if the refresh fails.
                api.salary.getById(salaryId).then(salary => {
                    const saved = salary.files?.find(item => item.id === id);
                    if (saved) onLinked(saved);
                }).catch(() => setError('File linked. Reopen this salary to refresh file details.'));
            } else {
                await api.file.deleteFile(id);
            }
            const remaining = uploads.filter(file => file.id !== id);
            setUploads(remaining);
            onPending(remaining.length > 0);
        } catch {
            setError(`Could not ${action} the file. Please try again.`);
        } finally {
            setBusy(false);
        }
    };

    return (
        <fieldset className="mt-3" disabled={busy || saving}>
            <legend className="fs-6">Files</legend>
            <FileDropzone {...dropzone} />
            {busy && <div role="status">Processing files…</div>}
            {error && <Alert className="mt-2" variant="danger">{error}</Alert>}
            {uploads.length > 0 && <p className="form-text">Link or discard each upload before leaving. Links are saved immediately.</p>}
            {uploads.map(file => (
                <div key={file.id} className="mb-2">
                    <FileDetails file={{ ...file, name: file.original }} />
                    <div className="d-flex flex-wrap gap-2 mt-1">
                        <Form.Control className="w-auto flex-grow-1" aria-label={`Name for ${file.original}`} value={file.name}
                            onKeyDown={event => {
                                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                                event.preventDefault();
                                if (!event.repeat && file.name.trim()) finish(file, 'link');
                            }}
                            onChange={event => setUploads(uploads.map(item => item === file ? { ...item, name: event.target.value } : item))} />
                        <Button type="button" disabled={!file.name.trim()} onClick={() => finish(file, 'link')}>Link</Button>
                        <Button type="button" variant="outline-danger" onClick={() => finish(file, 'discard')}>Discard</Button>
                    </div>
                </div>
            ))}
            {files?.map(file => <FileDetails key={file.id} file={file} />)}
        </fieldset>
    );
}
