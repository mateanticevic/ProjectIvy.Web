import React from 'react';
import { Button } from 'react-bootstrap';
import { DropzoneState } from 'react-dropzone';
import { FaCloudUploadAlt } from 'react-icons/fa';

export function FileDropzone({ getRootProps, getInputProps, isDragActive, open }: DropzoneState) {
    return (
        <div
            {...getRootProps()}
            className={`expense-dropzone d-flex flex-column align-items-center gap-2 rounded-3 p-4 ${isDragActive ? 'border-primary bg-primary-subtle' : 'bg-body-tertiary'}`}
        >
            <input {...getInputProps()} />
            <FaCloudUploadAlt className="text-primary" size={36} aria-hidden="true" />
            <span className="fw-semibold">{isDragActive ? 'Drop files to upload' : 'Drag and drop files here'}</span>
            <Button type="button" onClick={open}>Choose files</Button>
        </div>
    );
}
