import React, { useState } from 'react';
import { filesize } from 'filesize';
import { FormControl, Button } from 'react-bootstrap';
import FontAwesome from 'react-fontawesome';

import api from 'api/main';
import Select from 'components/select';
import { UploadedFile } from 'types/common';
import { components } from 'types/ivy-types';

type ExpenseFileBinding = components['schemas']['ExpenseFileBinding'];
type FileType = components['schemas']['FileType'];

interface Props {
    fileTypes: FileType[];
    uploadedFile: UploadedFile;
    isLinking: boolean;
    onDeleted: (fileId: string) => void;
    linkFile: (fileId: string, expenseFile: ExpenseFileBinding) => void;
}

export const ExpenseFileUploadRow = ({ fileTypes, uploadedFile, isLinking, linkFile, onDeleted }: Props) => {
    const [name, setName] = useState('');
    const [fileTypeId, setFileTypeId] = useState(fileTypes[0]?.id);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteFailed, setDeleteFailed] = useState(false);

    const deleteFile = async () => {
        setIsDeleting(true);
        setDeleteFailed(false);
        try {
            await api.file.deleteFile(uploadedFile.id);
            onDeleted(uploadedFile.id);
        } catch {
            setDeleteFailed(true);
            setIsDeleting(false);
        }
    };

    return (
        <tr>
            <td className="text-break">
                {uploadedFile.file.name}
                <div className="small text-body-secondary">{uploadedFile.file.type}</div>
                {deleteFailed && <div role="alert" className="text-danger">Could not delete the file. Please try again.</div>}
            </td>
            <td>{filesize(uploadedFile.file.size)}</td>
            <td>
                <FormControl value={name} placeholder="Name" type="text" onChange={e => setName(e.target.value)} />
            </td>
            <td>
                <Select
                    options={fileTypes}
                    onChange={id => setFileTypeId(id)}
                    selected={fileTypeId}
                />
            </td>
            <td>
                <Button className="pull-right" variant="primary" size="sm" disabled={isLinking || isDeleting} onClick={() => linkFile(uploadedFile.id, { name, typeId: fileTypeId })}>
                    <FontAwesome name="link" /> Link
                </Button>&nbsp;
                <Button className="pull-right" variant="danger" size="sm" disabled={isLinking || isDeleting} onClick={deleteFile}>
                    <FontAwesome name="trash" /> {isDeleting ? 'Deleting…' : 'Delete'}
                </Button>
            </td>
        </tr>
    );
};
