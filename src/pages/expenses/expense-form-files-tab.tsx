import React, { useEffect, useState } from 'react';
import { Button, Col, Row, Table } from 'react-bootstrap';
import { useDropzone } from 'react-dropzone';
import { FaCloudUploadAlt } from 'react-icons/fa';

import { UploadedFile } from 'types/common';
import { ExpenseFileRow } from './expense-file-row';
import { ExpenseFileUploadRow } from './expense-file-upload-row';
import { components } from 'types/ivy-types';
import { getFilesFromEvent } from 'utils/dropzone-helper';

type ExpenseFile = components['schemas']['ExpenseFile'];

type ExpenseFileBinding = components['schemas']['ExpenseFileBinding'];
type FileType = components['schemas']['FileType'];

interface Props {
    files?: ExpenseFile[] | null;
    fileTypes: FileType[];
    linkFile: (fileId: string, expenseFile: ExpenseFileBinding) => Promise<boolean>;
    uploadFile: (file: File) => Promise<string>;
}

const ExpenseFormFilesTab = ({ uploadFile, files, linkFile, fileTypes }: Props) => {
    const { acceptedFiles, getRootProps, getInputProps, isDragActive, open } = useDropzone({
        getFilesFromEvent,
        noClick: true,
        noKeyboard: true,
    });
    const [isLinking, setIsLinking] = useState(false);
    const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);

    useEffect(() => {
        async function effect() {
            const newUploadedFiles = await Promise.all(acceptedFiles.filter(file => !uploadedFiles.some(uf => uf.file == file))
                .map(async (file) => {
                    const fileId = await uploadFile(file);
                    return {
                        id: fileId,
                        file,
                    };
                }));

            setUploadedFiles(current => [...current, ...newUploadedFiles]);
        }

        effect();
    }, [acceptedFiles]);

    const removeUpload = (fileId: string) => {
        setUploadedFiles(current => current.filter(x => x.id !== fileId));
    };

    const onLinkFile = async (fileId: string, expenseFile: ExpenseFileBinding) => {
        setIsLinking(true);
        try {
            if (await linkFile(fileId, expenseFile)) {
                removeUpload(fileId);
            }
        } finally {
            setIsLinking(false);
        }
    };

    return (
        <React.Fragment>
            {files && files.length > 0 &&
                <Row>
                    <Col lg={12}>
                        <Table responsive>
                            <tbody>
                                {files &&
                                    files.map((expenseFile, index) => <ExpenseFileRow key={expenseFile.file?.id ?? index} expenseFile={expenseFile} />)
                                }
                            </tbody>
                        </Table>
                    </Col>
                </Row>
            }
            <div
                {...getRootProps()}
                className={`expense-dropzone d-flex flex-column align-items-center gap-2 rounded-3 p-4 ${isDragActive ? 'border-primary bg-primary-subtle' : 'bg-body-tertiary'}`}
            >
                <input {...getInputProps()} />
                <FaCloudUploadAlt className="text-primary" size={36} aria-hidden="true" />
                <span className="fw-semibold">{isDragActive ? 'Drop files to upload' : 'Drag and drop files here'}</span>
                <Button type="button" onClick={open}>Choose files</Button>
            </div>
            <Row>
                <Col lg={12}>
                    {uploadedFiles?.length > 0 &&
                        <Table responsive>
                            <tbody>
                                {uploadedFiles.map(uploadedFile =>
                                    <ExpenseFileUploadRow
                                        key={uploadedFile.id}
                                        fileTypes={fileTypes}
                                        isLinking={isLinking}
                                        onDeleted={removeUpload}
                                        linkFile={onLinkFile}
                                        uploadedFile={uploadedFile}
                                    />
                                )}
                            </tbody>
                        </Table>
                    }
                </Col>
            </Row>
        </React.Fragment>
    );
};

export default ExpenseFormFilesTab;
