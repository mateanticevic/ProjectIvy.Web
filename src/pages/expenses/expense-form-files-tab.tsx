import React, { useEffect, useState } from 'react';
import { Col, Row, Table } from 'react-bootstrap';
import { useDropzone } from 'react-dropzone';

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
    linkFile: (fileId: string, expenseFile: ExpenseFileBinding) => void;
    uploadFile: (file: File) => Promise<string>;
}

const ExpenseFormFilesTab = ({ uploadFile, files, linkFile, fileTypes }: Props) => {
    const { acceptedFiles, getRootProps, getInputProps } = useDropzone({ getFilesFromEvent });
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

            setUploadedFiles([
                ...uploadedFiles,
                ...newUploadedFiles,
            ]);
        }

        effect();
    }, [acceptedFiles]);

    const onLinkFile = (fileId: string, expenseFile: ExpenseFileBinding) => {
        linkFile(fileId, expenseFile);
        setUploadedFiles(uploadedFiles.filter(x => x.id != fileId));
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
            <Row>
                <Col lg={12}>
                    <div className="dropzone" {...getRootProps()}>
                        <input {...getInputProps()} />
                        Drag & drop or click here
                    </div>
                </Col>
            </Row>
            <Row>
                <Col lg={12}>
                    {uploadedFiles?.length > 0 &&
                        <Table responsive>
                            <tbody>
                                {uploadedFiles.map(uploadedFile =>
                                    <ExpenseFileUploadRow
                                        key={uploadedFile.id}
                                        fileTypes={fileTypes}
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
