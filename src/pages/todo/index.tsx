import React, { useCallback, useEffect, useRef, useState } from 'react';
import AsyncCreatableSelect from 'react-select/async-creatable';
import AsyncSelect from 'react-select/async';
import { SelectInstance, SingleValue, StylesConfig } from 'react-select';
import { Badge, Button, Card, Col, Container, Dropdown, Form, Modal, Row, Tab, Tabs, ToggleButton, ToggleButtonGroup } from 'react-bootstrap';
import moment from 'moment';

import api from 'api/main';
import { DatetimeInput, MarkdownPreview, SmartScroll } from 'components';
import Spinner from 'components/spinner';
import { components } from 'types/ivy-types';
import { useReactSelectStyles } from 'utils/react-select-dark-theme';
import { IoPricetag } from 'react-icons/io5';
import { FaRoute } from 'react-icons/fa';

type ToDo = components['schemas']['ToDo'];
type Tag = components['schemas']['Tag'];
type Trip = components['schemas']['Trip'];
type ToDoWithTrips = ToDo & { trips?: Trip[] | null };
type TagInt32KeyValuePair = components['schemas']['TagInt32KeyValuePair'];
type CurrencyDecimalKeyValuePair = components['schemas']['CurrencyDecimalKeyValuePair'];
type TagCurrencyDecimalKeyValuePairIEnumerableKeyValuePair = components['schemas']['TagCurrencyDecimalKeyValuePairIEnumerableKeyValuePair'];
type TripInt32KeyValuePair = components['schemas']['TripInt32KeyValuePair'];
type SelectTagOption = { value: string; label: string; __isNew__?: boolean };
type SelectTripOption = { value: string; label: string };
type TagFilterMetricMode = 'count' | 'sum';
type TagFilterBadgeValue = {
    key?: Tag;
    value: string;
};
const TODO_PAGE_SIZE = 20;

const formatEstimatedPrice = (item: ToDo) => {
    const amount = item.estimatedPrice;
    if (amount === null || amount === undefined) {
        return '';
    }

    const symbol = item.currency?.symbol?.trim();

    if (symbol) {
        return `${amount}${symbol}`;
    }

    return `${amount}`;
};

const formatTagSum = (value?: CurrencyDecimalKeyValuePair[] | null) => {
    const firstValue = value?.[0];
    const amount = firstValue?.value;

    if (amount === null || amount === undefined) {
        return '0';
    }

    const symbol = firstValue?.key?.symbol?.trim();
    if (symbol) {
        return `${symbol}${amount}`;
    }

    return `${amount}€`;
};

const formatDueDate = (dueDate?: string | null) => {
    if (!dueDate || !moment(dueDate).isValid()) {
        return '';
    }

    return moment(dueDate).format('Do MMMM YYYY');
};

const toTagFilterBadgeFromCount = (tagCount: TagInt32KeyValuePair): TagFilterBadgeValue => ({
    key: tagCount.key,
    value: `${tagCount.value ?? 0}`,
});

const toTagFilterBadgeFromSum = (tagSum: TagCurrencyDecimalKeyValuePairIEnumerableKeyValuePair): TagFilterBadgeValue => ({
    key: tagSum.key,
    value: formatTagSum(tagSum.value),
});

const TodoPage: React.FC = () => {
    const [todoItems, setTodoItems] = useState<ToDo[]>([]);
    const [completedItems, setCompletedItems] = useState<ToDo[]>([]);
    const [todoCount, setTodoCount] = useState(0);
    const [completedCount, setCompletedCount] = useState(0);
    const [tagFilterMode, setTagFilterMode] = useState<TagFilterMetricMode>('count');
    const [tagBadges, setTagBadges] = useState<TagFilterBadgeValue[]>([]);
    const [tripCounts, setTripCounts] = useState<TripInt32KeyValuePair[]>([]);
    const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
    const [selectedTripIds, setSelectedTripIds] = useState<string[]>([]);
    const [from, setFrom] = useState<string | null>(null);
    const [to, setTo] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'todo' | 'completed'>('todo');
    const [todoPage, setTodoPage] = useState(1);
    const [completedPage, setCompletedPage] = useState(1);
    const [selectedTodoForEdit, setSelectedTodoForEdit] = useState<ToDo | null>(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isDescriptionEditMode, setIsDescriptionEditMode] = useState(false);
    const [editName, setEditName] = useState('');
    const [editDescription, setEditDescription] = useState('');
    const [editTags, setEditTags] = useState<SelectTagOption[]>([]);
    const [editTagSelectKey, setEditTagSelectKey] = useState(0);
    const [editEstimatedPrice, setEditEstimatedPrice] = useState('');
    const [editDueDate, setEditDueDate] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingMoreTodo, setIsLoadingMoreTodo] = useState(false);
    const [isLoadingMoreCompleted, setIsLoadingMoreCompleted] = useState(false);
    const [isUpdatingTodoInModal, setIsUpdatingTodoInModal] = useState(false);
    const [updatingItemFor, setUpdatingItemFor] = useState<string | null>(null);
    const [deletingItemFor, setDeletingItemFor] = useState<string | null>(null);
    const [openTagDropdownFor, setOpenTagDropdownFor] = useState<string | null>(null);
    const [openTripDropdownFor, setOpenTripDropdownFor] = useState<string | null>(null);
    const [assigningTagFor, setAssigningTagFor] = useState<string | null>(null);
    const [assigningTripFor, setAssigningTripFor] = useState<string | null>(null);
    const reactSelectStyles = useReactSelectStyles();
    const tagSelectStyles = reactSelectStyles as StylesConfig<SelectTagOption, false>;
    const tripSelectStyles = reactSelectStyles as StylesConfig<SelectTripOption, false>;
    const modalTagSelectRef = useRef<SelectInstance<SelectTagOption, false>>(null);
    const shouldFocusModalTagSelect = useRef(false);

    const getItemKey = useCallback((item: ToDo) => item.id ?? item.name ?? '', []);

    const loadTagOptions = useCallback((search: string, callback: (options: SelectTagOption[]) => void) => {
        api.tag.get({ Search: search, PageSize: 10 })
            .then(data => {
                const options = (data.items ?? []).reduce<SelectTagOption[]>((result, tag) => {
                    if (tag.id && tag.name) {
                        result.push({ value: tag.id, label: tag.name });
                    }

                    return result;
                }, []);
                callback(options);
            })
            .catch(() => callback([]));
    }, []);

    const loadTripOptions = useCallback((search: string, callback: (options: SelectTripOption[]) => void) => {
        api.trip.get({ Search: search, PageSize: 10 })
            .then(data => {
                const options = (data.items ?? []).reduce<SelectTripOption[]>((result, trip: Trip) => {
                    if (trip.id && trip.name) {
                        result.push({ value: trip.id, label: trip.name });
                    }

                    return result;
                }, []);
                callback(options);
            })
            .catch(() => callback([]));
    }, []);

    const loadTodos = useCallback(() => {
        setIsLoading(true);
        setTodoPage(1);
        setCompletedPage(1);
        const filters = {
            ...(selectedTagIds.length > 0 ? { TagId: selectedTagIds } : {}),
            ...(selectedTripIds.length > 0 ? { TripId: selectedTripIds } : {}),
            ...(from ? { From: from } : {}),
            ...(to ? { To: to } : {}),
        };
        const hasFilters = selectedTagIds.length > 0 || selectedTripIds.length > 0 || !!from || !!to;
        const countFilters = {
            ...(hasFilters ? filters : {}),
            IsCompleted: activeTab === 'completed'
        };
        const tagBadgesPromise: Promise<TagFilterBadgeValue[]> = tagFilterMode === 'count'
            ? api.todo.getCountByTag(countFilters).then(data => (data ?? []).map(toTagFilterBadgeFromCount))
            : api.todo.getSumByTag(countFilters).then(data => (data ?? []).map(toTagFilterBadgeFromSum));

        Promise.all([
            api.todo.get({ IsCompleted: false, Page: 1, PageSize: TODO_PAGE_SIZE, ...(hasFilters ? filters : {}) }),
            api.todo.get({ IsCompleted: true, Page: 1, PageSize: TODO_PAGE_SIZE, ...(hasFilters ? filters : {}) }),
            tagBadgesPromise,
            api.todo.getCountByTrip(countFilters)
        ])
            .then(([todoData, completedData, tagBadgesData, tripCountsData]) => {
                setTodoItems(todoData.items ?? []);
                setCompletedItems(completedData.items ?? []);
                setTodoCount(todoData.count ?? 0);
                setCompletedCount(completedData.count ?? 0);
                setTagBadges(tagBadgesData ?? []);
                setTripCounts(tripCountsData ?? []);
            })
            .catch(() => {
                setTodoItems([]);
                setCompletedItems([]);
                setTodoCount(0);
                setCompletedCount(0);
                setTagBadges([]);
                setTripCounts([]);
            })
            .finally(() => setIsLoading(false));
    }, [activeTab, selectedTagIds, selectedTripIds, from, to, tagFilterMode]);

    useEffect(() => {
        loadTodos();
    }, [loadTodos]);

    useEffect(() => {
        if (shouldFocusModalTagSelect.current) {
            shouldFocusModalTagSelect.current = false;
            modalTagSelectRef.current?.focus();
        }
    }, [editTagSelectKey]);

    const onOpenCreateModal = () => {
        setSelectedTodoForEdit(null);
        setEditName('');
        setEditDescription('');
        setEditTags([]);
        setEditTagSelectKey(0);
        setEditEstimatedPrice('');
        setEditDueDate('');
        setIsDescriptionEditMode(false);
        setIsEditModalOpen(true);
    };

    const onOpenEditModal = (item: ToDo) => {
        if (!item.id) {
            return;
        }

        setSelectedTodoForEdit(item);
        setEditName(item.name ?? '');
        setEditDescription(item.description ?? '');
        setEditTags((item.tags ?? []).reduce<SelectTagOption[]>((result, tag) => {
            if (tag.id && tag.name) {
                result.push({ value: tag.id, label: tag.name });
            }

            return result;
        }, []));
        setEditTagSelectKey(0);
        setEditEstimatedPrice(item.estimatedPrice === null || item.estimatedPrice === undefined ? '' : `${item.estimatedPrice}`);
        setEditDueDate(item.dueDate && moment(item.dueDate).isValid() ? moment(item.dueDate).format('YYYY-MM-DD') : '');
        setIsDescriptionEditMode(false);
        setIsEditModalOpen(true);
    };

    const onCloseEditModal = () => {
        if (isUpdatingTodoInModal) {
            return;
        }

        setIsEditModalOpen(false);
        setSelectedTodoForEdit(null);
        setIsDescriptionEditMode(false);
        setEditName('');
        setEditDescription('');
        setEditTags([]);
        setEditTagSelectKey(0);
        setEditEstimatedPrice('');
        setEditDueDate('');
    };

    const resolveTagFromSelectedOption = async (selected: SelectTagOption) => {
        if (!selected.__isNew__) {
            return selected.value ? { id: selected.value, name: selected.label } : null;
        }

        const tagName = selected.label?.trim();
        if (!tagName) {
            return null;
        }

        await api.tag.post({ name: tagName });

        const tagData = await api.tag.get({ Search: tagName, PageSize: 20 });
        const createdTag = (tagData.items ?? []).find((tag: Tag) =>
            (tag.name ?? '').trim().toLocaleLowerCase() === tagName.toLocaleLowerCase()
        );

        if (!createdTag?.id || !createdTag.name) {
            return null;
        }

        return { id: createdTag.id, name: createdTag.name };
    };

    const onSaveTodo = () => {
        if (isUpdatingTodoInModal) {
            return;
        }

        const trimmedName = editName.trim();
        const trimmedDescription = editDescription.trim();
        const trimmedEstimatedPrice = editEstimatedPrice.trim();
        const trimmedDueDate = editDueDate.trim();
        const parsedEstimatedPrice = trimmedEstimatedPrice === '' ? null : Number(trimmedEstimatedPrice);

        if (!trimmedName || Number.isNaN(parsedEstimatedPrice)) {
            return;
        }

        setIsUpdatingTodoInModal(true);
        const tagIds = editTags
            .map(tag => tag.value)
            .filter(tagId => !!tagId);
        const saveTodoPromise = selectedTodoForEdit?.id
            ? api.todo.put(selectedTodoForEdit.id, {
                name: trimmedName,
                description: trimmedDescription === '' ? undefined : trimmedDescription,
                estimatedPrice: parsedEstimatedPrice,
                dueDate: trimmedDueDate === '' ? null : trimmedDueDate,
                tagIds,
            })
            : api.todo.post({
                name: trimmedName,
                description: trimmedDescription === '' ? undefined : trimmedDescription,
                estimatedPrice: parsedEstimatedPrice,
                dueDate: trimmedDueDate === '' ? null : trimmedDueDate,
                tagIds,
            });

        saveTodoPromise
            .then(() => {
                onCloseEditModal();
                loadTodos();
            })
            .finally(() => setIsUpdatingTodoInModal(false));
    };

    const onTagSelected = (item: ToDo, selected: SingleValue<SelectTagOption>) => {
        if (!item.id || !selected) {
            return;
        }

        const itemKey = getItemKey(item);
        if (!itemKey) {
            return;
        }

        setAssigningTagFor(itemKey);

        const selectedLabel = (selected.label ?? '').trim().toLocaleLowerCase();
        const isAlreadyAssigned = (item.tags ?? []).some(tag =>
            (tag.id && tag.id === selected.value)
            || ((tag.name ?? '').trim().toLocaleLowerCase() === selectedLabel)
        );

        if (isAlreadyAssigned) {
            setAssigningTagFor(null);
            setOpenTagDropdownFor(null);
            return;
        }

        const assignTag = async () => {
            let tagId = selected.value;

            if (selected.__isNew__) {
                const resolvedTag = await resolveTagFromSelectedOption(selected);
                if (!resolvedTag?.id) {
                    return;
                }

                tagId = resolvedTag.id;
            }

            await api.todo.postTag(item.id as string, tagId);
            setOpenTagDropdownFor(null);
            loadTodos();
        };

        assignTag().finally(() => setAssigningTagFor(null));
    };

    const onModalTagSelected = (selected: SingleValue<SelectTagOption>) => {
        if (!selected) {
            return;
        }

        resolveTagFromSelectedOption(selected)
            .then(resolvedTag => {
                shouldFocusModalTagSelect.current = true;
                if (!resolvedTag) {
                    setEditTagSelectKey(current => current + 1);
                    return;
                }

                setEditTags(current => {
                    const isAlreadyAdded = current.some(tag => tag.value === resolvedTag.id);
                    if (isAlreadyAdded) {
                        return current;
                    }

                    return [...current, { value: resolvedTag.id, label: resolvedTag.name }];
                });
                setEditTagSelectKey(current => current + 1);
            });
    };

    const onRemoveModalTag = (tagId: string) => {
        if (!tagId) {
            return;
        }

        setEditTags(current => current.filter(tag => tag.value !== tagId));
    };

    const onToggleCompleted = (item: ToDo, isCompleted: boolean) => {
        if (!item.id) {
            return;
        }

        const itemKey = getItemKey(item);
        if (!itemKey || updatingItemFor === itemKey) {
            return;
        }

        setUpdatingItemFor(itemKey);

        api.todo.put(item.id, {
            name: item.name,
            description: item.description,
            isCompleted,
        })
            .then(() => loadTodos())
            .finally(() => setUpdatingItemFor(null));
    };

    const onTripSelected = (item: ToDo, selected: SingleValue<SelectTripOption>) => {
        if (!item.id || !selected?.value) {
            return;
        }

        const itemKey = getItemKey(item);
        if (!itemKey) {
            return;
        }

        setAssigningTripFor(itemKey);

        api.trip.addToDo(selected.value, item.id)
            .then(() => {
                setOpenTripDropdownFor(null);
                loadTodos();
            })
            .finally(() => setAssigningTripFor(null));
    };

    const onDeleteTodo = (item: ToDo) => {
        if (!item.id) {
            return;
        }

        const itemKey = getItemKey(item);
        if (!itemKey || deletingItemFor === itemKey || updatingItemFor === itemKey) {
            return;
        }

        setDeletingItemFor(itemKey);

        api.todo.deleteToDo(item.id)
            .then(() => loadTodos())
            .finally(() => setDeletingItemFor(null));
    };

    const toggleTagSelection = (tag?: Tag | null) => {
        const tagId = tag?.id;
        if (!tagId) {
            return;
        }

        setSelectedTagIds(current =>
            current.includes(tagId)
                ? current.filter(x => x !== tagId)
                : [...current, tagId]
        );
    };

    const loadMoreTodo = () => {
        if (isLoadingMoreTodo || todoItems.length >= todoCount) {
            return;
        }

        const nextPage = todoPage + 1;
        const filters = {
            ...(selectedTagIds.length > 0 ? { TagId: selectedTagIds } : {}),
            ...(selectedTripIds.length > 0 ? { TripId: selectedTripIds } : {}),
            ...(from ? { From: from } : {}),
            ...(to ? { To: to } : {}),
        };

        setIsLoadingMoreTodo(true);
        api.todo.get({ IsCompleted: false, Page: nextPage, PageSize: TODO_PAGE_SIZE, ...filters })
            .then(data => {
                const nextItems = data.items ?? [];
                setTodoItems(current => [...current, ...nextItems]);
                setTodoCount(data.count ?? 0);
                setTodoPage(nextPage);
            })
            .finally(() => setIsLoadingMoreTodo(false));
    };

    const loadMoreCompleted = () => {
        if (isLoadingMoreCompleted || completedItems.length >= completedCount) {
            return;
        }

        const nextPage = completedPage + 1;
        const filters = {
            ...(selectedTagIds.length > 0 ? { TagId: selectedTagIds } : {}),
            ...(selectedTripIds.length > 0 ? { TripId: selectedTripIds } : {}),
            ...(from ? { From: from } : {}),
            ...(to ? { To: to } : {}),
        };

        setIsLoadingMoreCompleted(true);
        api.todo.get({ IsCompleted: true, Page: nextPage, PageSize: TODO_PAGE_SIZE, ...filters })
            .then(data => {
                const nextItems = data.items ?? [];
                setCompletedItems(current => [...current, ...nextItems]);
                setCompletedCount(data.count ?? 0);
                setCompletedPage(nextPage);
            })
            .finally(() => setIsLoadingMoreCompleted(false));
    };

    const renderTodoList = (
        items: ToDo[],
        emptyLabel: string,
        isCompletedList: boolean,
        totalCount: number,
        isLoadingMore: boolean,
        onLoadMore: () => void,
    ) => {
        if (items.length === 0) {
            return <div className="text-center text-muted py-3">{emptyLabel}</div>;
        }

        return (
            <SmartScroll
                dataLength={items.length}
                hasMore={items.length < totalCount}
                isLoading={isLoadingMore}
                onLoadMore={onLoadMore}
            >
                <div className="d-flex flex-column gap-2">
                    {items.map(item => (
                        <Card key={item.id ?? item.name}>
                            <Card.Body className="d-flex justify-content-between align-items-center py-2">
                                <div className="d-flex align-items-center gap-2">
                                    <Form.Check
                                        type="checkbox"
                                        checked={isCompletedList}
                                        disabled={!item.id || updatingItemFor === getItemKey(item) || deletingItemFor === getItemKey(item)}
                                        onChange={x => onToggleCompleted(item, x.currentTarget.checked)}
                                        aria-label={`Mark ${item.name ?? 'todo item'} as completed`}
                                    />
                                    <div className="d-flex align-items-center gap-2">
                                        <div
                                            className="fw-semibold"
                                            role={item.id ? 'button' : undefined}
                                            tabIndex={item.id ? 0 : undefined}
                                            onClick={() => item.id && onOpenEditModal(item)}
                                            onKeyDown={event => {
                                                if (!item.id) {
                                                    return;
                                                }

                                                if (event.key === 'Enter' || event.key === ' ') {
                                                    event.preventDefault();
                                                    onOpenEditModal(item);
                                                }
                                            }}
                                        >
                                            {item.name}
                                        </div>
                                        {item.estimatedPrice !== null && item.estimatedPrice !== undefined && (
                                            <Badge bg="info" text="dark">
                                                {formatEstimatedPrice(item)}
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                                <div className="d-flex gap-1 flex-wrap justify-content-end align-items-center">
                                    {item.dueDate && (
                                        formatDueDate(item.dueDate) && (
                                            <Badge bg="warning" text="dark">
                                                {formatDueDate(item.dueDate)}
                                            </Badge>
                                        )
                                    )}
                                    {((item as ToDoWithTrips).trips ?? []).length > 0 && (
                                        ((item as ToDoWithTrips).trips ?? []).map(trip => (
                                            <Badge key={`trip-${trip.id ?? trip.name}`} bg="secondary">
                                                {trip.name}
                                            </Badge>
                                        ))
                                    )}
                                    {(item.tags ?? []).length > 0 ? (
                                        (item.tags ?? []).map(tag => (
                                            <Badge key={tag.id ?? tag.name} bg="secondary">
                                                {tag.name}
                                            </Badge>
                                        ))
                                    ) : (
                                        <Badge bg="light" text="dark">No labels</Badge>
                                    )}
                                    <Dropdown
                                        align="end"
                                        autoClose="outside"
                                        show={openTagDropdownFor === getItemKey(item)}
                                        onToggle={isOpen => setOpenTagDropdownFor(isOpen ? getItemKey(item) : null)}
                                    >
                                        <Dropdown.Toggle
                                            size="sm"
                                            variant="outline-secondary"
                                            className="py-0 px-2"
                                            id={`todo-tag-toggle-${getItemKey(item)}`}
                                            disabled={!item.id || assigningTagFor === getItemKey(item) || updatingItemFor === getItemKey(item) || deletingItemFor === getItemKey(item)}
                                        >
                                            <IoPricetag />
                                        </Dropdown.Toggle>
                                        <Dropdown.Menu className="p-2" style={{ minWidth: 260 }}>
                                            <AsyncCreatableSelect<SelectTagOption, false>
                                                loadOptions={loadTagOptions}
                                                defaultOptions
                                                isClearable
                                                styles={tagSelectStyles}
                                                isDisabled={assigningTagFor === getItemKey(item) || updatingItemFor === getItemKey(item) || deletingItemFor === getItemKey(item)}
                                                placeholder="Search or create tag"
                                                onChange={option => onTagSelected(item, option)}
                                                formatCreateLabel={value => `Create "${value}"`}
                                                noOptionsMessage={({ inputValue }) => inputValue ? 'No tags found' : 'Type to search tags'}
                                            />
                                        </Dropdown.Menu>
                                    </Dropdown>
                                    <Dropdown
                                        align="end"
                                        autoClose="outside"
                                        show={openTripDropdownFor === getItemKey(item)}
                                        onToggle={isOpen => setOpenTripDropdownFor(isOpen ? getItemKey(item) : null)}
                                    >
                                        <Dropdown.Toggle
                                            size="sm"
                                            variant="outline-secondary"
                                            className="py-0 px-2"
                                            id={`todo-trip-toggle-${getItemKey(item)}`}
                                            disabled={!item.id || assigningTripFor === getItemKey(item) || updatingItemFor === getItemKey(item) || deletingItemFor === getItemKey(item)}
                                        >
                                            <FaRoute />
                                        </Dropdown.Toggle>
                                        <Dropdown.Menu className="p-2" style={{ minWidth: 260 }}>
                                            <AsyncSelect<SelectTripOption, false>
                                                loadOptions={loadTripOptions}
                                                defaultOptions
                                                isClearable
                                                styles={tripSelectStyles}
                                                isDisabled={assigningTripFor === getItemKey(item) || updatingItemFor === getItemKey(item) || deletingItemFor === getItemKey(item)}
                                                placeholder="Search trip"
                                                onChange={option => onTripSelected(item, option)}
                                                noOptionsMessage={({ inputValue }) => inputValue ? 'No trips found' : 'Type to search trips'}
                                            />
                                        </Dropdown.Menu>
                                    </Dropdown>
                                    <Button
                                        size="sm"
                                        variant="outline-danger"
                                        className="py-0 px-2"
                                        disabled={!item.id || deletingItemFor === getItemKey(item) || updatingItemFor === getItemKey(item)}
                                        onClick={() => onDeleteTodo(item)}
                                    >
                                        Delete
                                    </Button>
                                </div>
                            </Card.Body>
                        </Card>
                    ))}
                </div>
            </SmartScroll>
        );
    };

    const renderTagFilters = () => {
        if (tagBadges.length === 0) {
            return null;
        }

        return (
            <div className="border-top pt-3">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <h2 className="small fw-semibold mb-0" id="todo-tag-filters">Filter by tags</h2>
                    <ToggleButtonGroup
                        type="radio"
                        name="todo-tag-filter-mode"
                        aria-labelledby="todo-tag-filters"
                        size="sm"
                        value={tagFilterMode}
                        onChange={(value: string) => setTagFilterMode(value as TagFilterMetricMode)}
                    >
                        <ToggleButton
                            id="todo-tag-filter-mode-count"
                            type="radio"
                            variant={tagFilterMode === 'count' ? 'secondary' : 'outline-secondary'}
                            checked={tagFilterMode === 'count'}
                            value="count"
                            disabled={isLoading}
                            onChange={() => setTagFilterMode('count')}
                        >
                            Count
                        </ToggleButton>
                        <ToggleButton
                            id="todo-tag-filter-mode-sum"
                            type="radio"
                            variant={tagFilterMode === 'sum' ? 'secondary' : 'outline-secondary'}
                            checked={tagFilterMode === 'sum'}
                            value="sum"
                            disabled={isLoading}
                            onChange={() => setTagFilterMode('sum')}
                        >
                            Sum
                        </ToggleButton>
                    </ToggleButtonGroup>
                </div>
                <div className="d-flex flex-wrap gap-2">
                    {tagBadges.map(tagBadge => {
                        const tagId = tagBadge.key?.id;
                        const isSelected = tagId ? selectedTagIds.includes(tagId) : false;

                        return (
                            <Button
                                key={tagBadge.key?.id ?? tagBadge.key?.name}
                                size="sm"
                                variant={isSelected ? 'primary' : 'outline-secondary'}
                                className="rounded-pill d-inline-flex align-items-center gap-2 px-2 py-1 text-start text-break"
                                aria-pressed={isSelected}
                                disabled={!tagId || isLoading}
                                onClick={() => toggleTagSelection(tagBadge.key)}
                            >
                                <span>{tagBadge.key?.name ?? 'Unknown'}</span>
                                <Badge pill bg="body-secondary" text="body">{tagBadge.value}</Badge>
                            </Button>
                        );
                    })}
                </div>
            </div>
        );
    };

    const toggleTripSelection = (trip?: Trip | null) => {
        const tripId = trip?.id;
        if (!tripId) {
            return;
        }

        setSelectedTripIds(current =>
            current.includes(tripId)
                ? current.filter(x => x !== tripId)
                : [...current, tripId]
        );
    };

    const renderTripFilters = () => {
        if (tripCounts.length === 0) {
            return null;
        }

        return (
            <div className="border-top pt-3">
                <h2 className="small fw-semibold mb-2">Filter by trips</h2>
                <div className="d-flex flex-wrap gap-2">
                    {tripCounts.map(tripCount => {
                        const tripId = tripCount.key?.id;
                        const isSelected = tripId ? selectedTripIds.includes(tripId) : false;

                        return (
                            <Button
                                key={tripCount.key?.id ?? tripCount.key?.name}
                                size="sm"
                                variant={isSelected ? 'primary' : 'outline-secondary'}
                                className="rounded-pill d-inline-flex align-items-center gap-2 px-2 py-1 text-start text-break"
                                aria-pressed={isSelected}
                                disabled={!tripId || isLoading}
                                onClick={() => toggleTripSelection(tripCount.key)}
                            >
                                <span>{tripCount.key?.name ?? 'Unknown'}</span>
                                <Badge pill bg="body-secondary" text="body">{tripCount.value ?? 0}</Badge>
                            </Button>
                        );
                    })}
                </div>
            </div>
        );
    };

    const activeItemCount = activeTab === 'todo' ? todoCount : completedCount;
    const trimmedEditEstimatedPrice = editEstimatedPrice.trim();
    const isEditEstimatedPriceInvalid = trimmedEditEstimatedPrice !== '' && Number.isNaN(Number(trimmedEditEstimatedPrice));
    const isCreateMode = !selectedTodoForEdit?.id;
    const isSaveDisabled = !editName.trim() || isEditEstimatedPriceInvalid || isUpdatingTodoInModal;

    return (
        <Container>
            <Row className="g-3">
                <Col lg={3} md={12}>
                    <Card>
                        <Card.Header>
                            <div className="fw-semibold">Todo</div>
                            <small className="text-muted">{activeItemCount} items</small>
                        </Card.Header>
                        <Card.Body className="d-flex flex-column gap-3">
                            <div className="d-grid">
                                <Button onClick={onOpenCreateModal}>
                                    Add new todo
                                </Button>
                            </div>
                            <Row className="g-2">
                                <Col md={6}>
                                    <Form.Group controlId="todo-filter-from">
                                        <Form.Label className="small text-muted mb-1">From</Form.Label>
                                        <DatetimeInput
                                            inputProps={{ id: 'todo-filter-from', className: 'form-control form-control-sm' }}
                                            value={from ?? ''}
                                            onChange={value => setFrom(value || null)}
                                        />
                                    </Form.Group>
                                </Col>
                                <Col md={6}>
                                    <Form.Group controlId="todo-filter-to">
                                        <Form.Label className="small text-muted mb-1">To</Form.Label>
                                        <DatetimeInput
                                            inputProps={{ id: 'todo-filter-to', className: 'form-control form-control-sm' }}
                                            value={to ?? ''}
                                            onChange={value => setTo(value || null)}
                                        />
                                    </Form.Group>
                                </Col>
                            </Row>
                            {renderTagFilters()}
                            {renderTripFilters()}
                        </Card.Body>
                    </Card>
                </Col>
                <Col lg={9} md={12}>
                    {isLoading ? (
                        <div className="text-center py-4">
                            <Spinner size="2x" />
                        </div>
                    ) : (
                        <Tabs
                            activeKey={activeTab}
                            onSelect={key => {
                                setSelectedTagIds([]);
                                setSelectedTripIds([]);
                                setActiveTab((key as 'todo' | 'completed') || 'todo');
                            }}
                            className="mb-3"
                        >
                            <Tab eventKey="todo" title="To do">
                                {renderTodoList(todoItems, 'No todo items found', false, todoCount, isLoadingMoreTodo, loadMoreTodo)}
                            </Tab>
                            <Tab eventKey="completed" title="Completed">
                                {renderTodoList(completedItems, 'No completed items found', true, completedCount, isLoadingMoreCompleted, loadMoreCompleted)}
                            </Tab>
                        </Tabs>
                    )}
                </Col>
            </Row>

            <Modal show={isEditModalOpen} onHide={onCloseEditModal} backdrop="static" centered>
                <Modal.Header closeButton={!isUpdatingTodoInModal}>
                    <Modal.Title>{isCreateMode ? 'Add todo item' : 'Update todo item'}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form.Group className="mb-3">
                        <Form.Label>Name</Form.Label>
                        <Form.Control
                            value={editName}
                            onChange={x => setEditName(x.target.value)}
                            placeholder="Todo name"
                            disabled={isUpdatingTodoInModal}
                        />
                    </Form.Group>
                    <Form.Group className="mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <Form.Label className="mb-0">Description</Form.Label>
                            <ToggleButtonGroup
                                type="radio"
                                name="todo-description-mode"
                                size="sm"
                                value={isDescriptionEditMode ? 'edit' : 'preview'}
                                onChange={(value: string) => setIsDescriptionEditMode(value === 'edit')}
                            >
                                <ToggleButton
                                    id="todo-description-mode-preview"
                                    type="radio"
                                    variant={isDescriptionEditMode ? 'outline-secondary' : 'secondary'}
                                    checked={!isDescriptionEditMode}
                                    value="preview"
                                    disabled={isUpdatingTodoInModal}
                                    onChange={() => setIsDescriptionEditMode(false)}
                                >
                                    Preview
                                </ToggleButton>
                                <ToggleButton
                                    id="todo-description-mode-edit"
                                    type="radio"
                                    variant={isDescriptionEditMode ? 'secondary' : 'outline-secondary'}
                                    checked={isDescriptionEditMode}
                                    value="edit"
                                    disabled={isUpdatingTodoInModal}
                                    onChange={() => setIsDescriptionEditMode(true)}
                                >
                                    Edit
                                </ToggleButton>
                            </ToggleButtonGroup>
                        </div>
                        {isDescriptionEditMode ? (
                            <Form.Control
                                as="textarea"
                                rows={4}
                                value={editDescription}
                                onChange={x => setEditDescription(x.target.value)}
                                placeholder="Description"
                                disabled={isUpdatingTodoInModal}
                            />
                        ) : (
                            <div className="border rounded p-2" style={{ maxHeight: 200, overflow: 'auto' }}>
                                <MarkdownPreview content={editDescription} />
                            </div>
                        )}
                    </Form.Group>
                    <Form.Group className="mb-3">
                        <Form.Label>Tags</Form.Label>
                        <div className="d-flex gap-1 flex-wrap mb-2">
                            {editTags.length > 0 ? (
                                editTags.map(tag => (
                                    <Badge key={tag.value} bg="secondary" className="d-inline-flex align-items-center gap-1">
                                        {tag.label}
                                        <Button
                                            size="sm"
                                            variant="link"
                                            className="p-0 text-white text-decoration-none"
                                            disabled={isUpdatingTodoInModal}
                                            onClick={() => onRemoveModalTag(tag.value)}
                                        >
                                            x
                                        </Button>
                                    </Badge>
                                ))
                            ) : (
                                <Badge bg="light" text="dark">No tags selected</Badge>
                            )}
                        </div>
                        <AsyncCreatableSelect<SelectTagOption, false>
                            key={editTagSelectKey}
                            ref={modalTagSelectRef}
                            loadOptions={loadTagOptions}
                            defaultOptions
                            isClearable
                            styles={tagSelectStyles}
                            isDisabled={isUpdatingTodoInModal}
                            placeholder="Search or create tag"
                            onChange={onModalTagSelected}
                            formatCreateLabel={value => `Create "${value}"`}
                            noOptionsMessage={({ inputValue }) => inputValue ? 'No tags found' : 'Type to search tags'}
                        />
                    </Form.Group>
                    <Form.Group className="mb-3">
                        <Form.Label>Estimated price</Form.Label>
                        <Form.Control
                            type="number"
                            min={0}
                            step={1}
                            value={editEstimatedPrice}
                            onChange={x => setEditEstimatedPrice(x.target.value)}
                            placeholder="Estimated price"
                            disabled={isUpdatingTodoInModal}
                        />
                    </Form.Group>
                    <Form.Group>
                        <Form.Label>Due date</Form.Label>
                        <DatetimeInput
                            value={editDueDate}
                            inputProps={{ placeholder: 'Due date' }}
                            onChange={setEditDueDate}
                        />
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button onClick={onSaveTodo} disabled={isSaveDisabled}>
                        {isCreateMode ? 'Add' : 'Update'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </Container>
    );
};

export default TodoPage;
