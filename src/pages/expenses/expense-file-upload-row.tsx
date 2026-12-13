import React, { useState } from 'react';
import { filesize } from 'filesize';
import { FormControl, Button } from 'react-bootstrap';
import FontAwesome from 'react-fontawesome';

import Select from 'components/select';
import { UploadedFile } from 'types/common';
import { components } from 'types/ivy-types';

type ExpenseFileBinding = components['schemas']['ExpenseFileBinding'];
type FileType = components['schemas']['FileType'];

interface Props {
    fileTypes: FileType[];
    uploadedFile: UploadedFile;
    linkFile: (fileId: string, expenseFile: ExpenseFileBinding) => void;
}

export const ExpenseFileUploadRow = ({ fileTypes, uploadedFile, linkFile }: Props) => {
    const [name, setName] = useState('');
    const [fileTypeId, setFileTypeId] = useState(fileTypes[0].id);

    return (
        <tr>
            <td>{uploadedFile.file.type}</td>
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
                <Button className="pull-right" variant="primary" size="sm" onClick={() => linkFile(uploadedFile.id, { name, typeId: fileTypeId })}>
                    <FontAwesome name="link" /> Link
                </Button>&nbsp;
                <Button className="pull-right" variant="danger" size="sm">
                    <FontAwesome name="trash" /> Delete
                </Button>
            </td>
        </tr>
    );
};