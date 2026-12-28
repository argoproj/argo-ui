import {default as classNames} from 'classnames';
import * as React from 'react';
import { fromEvent, Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';

import { Checkbox } from '../checkbox';

export interface SelectOption {
    value: string;
    title: string;
}

interface State {
    selected: string[];
    toTop: boolean;
    opened: boolean;
    search: string;
    highlighted: number;
}

export interface SelectProps {
    placeholder?: string;
    value?: string | string[];
    options: Array<SelectOption | string>;
    onChange?: (option: SelectOption) => any;
    onMultiChange?: (options: SelectOption[]) => any;
    multiSelect?: boolean;
    id?: string;
}

require('./select.scss');

let nextId = 0;

function normalizeOptions(options: Array<SelectOption | string>) {
    return options.map((item) => typeof item === 'string' ? ({ value: item, title: item }) : item);
}

export class Select extends React.Component<SelectProps, State> {

    public static getDerivedStateFromProps(nextProps: SelectProps, prevState: State): Partial<State> | null {
        let selected: Array<string> = [];
        if (nextProps.value) {
            selected = Array.isArray(nextProps.value) ? nextProps.value : [nextProps.value];
        }
        const a = new Set(selected);
        const b = new Set(prevState.selected);
        const isEqual = a.size === b.size && Array.from(a).every((value) => b.has(value));
        if (!isEqual) {
            return { selected };
        }

        return null;
    }

    private el: HTMLElement | null = null;
    private searchEl: HTMLInputElement | null = null;
    private focusReceiverEl: HTMLInputElement | null = null;
    private subscription: Subscription | null = null;
    private skipOpenOnFocus = false;
    private readonly listId = `argo-select-${nextId++}`;

    public constructor(props: SelectProps) {
        super(props);
        this.state = { opened: false, search: '', selected: [], toTop: false, highlighted: 0 };
    }

    public componentDidMount() {
        this.subscription = fromEvent<MouseEvent>(document, 'click').pipe(
                filter((event) => !!this.el && !this.el.contains(event.target as Node) && this.state.opened),
            ).subscribe(() => this.setState({ opened: false }));
    }

    public componentWillUnmount() {
        if (this.subscription) {
            this.subscription.unsubscribe();
            this.subscription = null;
        }
    }

    public componentDidUpdate(_prevProps: SelectProps, prevState: State) {
        if (this.state.opened && (!prevState.opened || prevState.highlighted !== this.state.highlighted)) {
            this.scrollToHighlighted();
        }
        if (this.state.opened && !prevState.opened && this.searchEl) {
            this.searchEl.focus({ preventScroll: true });
        }
    }

    public render() {
        const selectedOptions = normalizeOptions(this.props.options).filter((item) => this.state.selected.includes(item.value));
        const options = this.getVisibleOptions();
        const highlighted = this.getHighlightedIndex(options);
        return (
            <div className='select' onBlur={(event) => this.onBlur(event)} ref={(el) => {
                if (el) {
                    this.el = el;
                }
            }}>
                {!this.state.opened && <input id={this.props.id} className='select__focus-receiver' type='text'
                    ref={(el) => { this.focusReceiverEl = el; }}
                    onFocus={() => this.onReceiverFocus()}
                    onBlur={(event) => this.onReceiverBlur(event)}
                    onKeyDown={(event) => this.onReceiverKeyDown(event)}/>}
                <div className='select__value' onClick={() => this.openDropdown()}>
                    {selectedOptions.length > 0 ? selectedOptions.map((item) => item.title).join(', ') : this.props.placeholder || ''}
                    <div className='select__value-arrow'><i className='argo-icon-expand-arrow'/></div>
                </div>
                <div className={classNames('select__options', { 'opened': this.state.opened, 'to-top': this.state.toTop })} tabIndex={-1}>
                    <input className='select__search' type='text' tabIndex={-1} placeholder='Search' value={this.state.search}
                        role='combobox' aria-autocomplete='list' aria-expanded={this.state.opened} aria-controls={this.listId}
                        aria-activedescendant={this.state.opened && highlighted > -1 ? this.optionId(highlighted) : undefined}
                        onKeyDown={(event) => this.onSearchKeyDown(event)}
                        onChange={(event) => this.onSearchChange(event)} ref={(el) => {
                            if (el) {
                                this.searchEl = el;
                            }
                        }} />
                    <div role='listbox' id={this.listId} aria-multiselectable={this.props.multiSelect}>
                        {options.map((option, index) => (
                            <div key={option.value}
                                    id={this.optionId(index)}
                                    role='option'
                                    aria-selected={this.isSelected(option)}
                                    className={classNames('select__option', { selected: this.isSelected(option), highlighted: index === highlighted })}
                                    onClick={() => this.onOptionClick(option, index)}>
                                {this.props.multiSelect && <Checkbox checked={this.isSelected(option)} tabIndex={-1}/>} <span>
                                    {option.title}
                                </span>
                            </div>
                        ))}
                    </div>
                    {options.length === 0 && <div className='select__empty'>No results</div>}
                </div>
            </div>
        );
    }

    private isSelected(option: SelectOption) {
        return !!this.state.selected.includes(option.value);
    }

    private optionId(index: number) {
        return `${this.listId}-option-${index}`;
    }

    private getVisibleOptions() {
        const search = this.state.search.toLocaleLowerCase();
        return normalizeOptions(this.props.options).filter((item) => !search || item.title.toLocaleLowerCase().includes(search));
    }

    // Options can shrink while the dropdown is open, so never point past the last one. Returns -1 if there are none.
    private getHighlightedIndex(options: SelectOption[]) {
        return Math.min(this.state.highlighted, options.length - 1);
    }

    private onSearchChange(event: React.ChangeEvent<HTMLInputElement>) {
        this.setState({ search: event.target.value, highlighted: 0 });
    }

    private onSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
        // Enter and arrows belong to the input method editor while it is composing text
        if (!this.state.opened || event.nativeEvent.isComposing) {
            return;
        }
        const options = this.getVisibleOptions();
        const highlighted = this.getHighlightedIndex(options);
        switch (event.key) {
            case 'ArrowDown':
                if (options.length > 0) {
                    this.setState({ highlighted: (highlighted + 1) % options.length });
                }
                break;
            case 'ArrowUp':
                if (options.length > 0) {
                    this.setState({ highlighted: (highlighted - 1 + options.length) % options.length });
                }
                break;
            case 'Enter':
                if (highlighted > -1) {
                    this.select(options[highlighted]);
                    if (!this.props.multiSelect) {
                        this.closeAndRestoreFocus();
                    }
                }
                break;
            case 'Escape':
                this.closeAndRestoreFocus();
                break;
            case 'Tab':
                // Not prevented: the browser moves on from the control, which is the only tab stop
                this.closeAndRestoreFocus();
                return;
            default:
                return;
        }
        // Handled here: do not submit a surrounding form or close a surrounding panel
        event.preventDefault();
        event.stopPropagation();
    }

    private onBlur(event: React.FocusEvent<HTMLElement>) {
        const target = event.relatedTarget as Node | null;
        if (this.state.opened && target && !event.currentTarget.contains(target)) {
            this.setState({ opened: false, search: '' });
        }
    }

    private onReceiverKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
            event.preventDefault();
            event.stopPropagation();
            this.openDropdown();
        }
    }

    private onReceiverFocus() {
        if (this.skipOpenOnFocus) {
            this.skipOpenOnFocus = false;
            return;
        }
        this.openDropdown();
    }

    private onReceiverBlur(event: React.FocusEvent<HTMLInputElement>) {
        // The element stays active when the whole window loses focus; do not reopen when the user comes back
        this.skipOpenOnFocus = document.activeElement === event.target;
    }

    private onOptionClick(option: SelectOption, index: number) {
        this.setState({ highlighted: index });
        this.select(option);
        if (this.props.multiSelect && this.searchEl) {
            // The dropdown stays open, so keep the keyboard working after a click
            this.searchEl.focus({ preventScroll: true });
        }
    }

    private closeAndRestoreFocus() {
        this.setState({ opened: false, search: '' }, () => {
            if (this.focusReceiverEl) {
                this.skipOpenOnFocus = true;
                this.focusReceiverEl.focus();
            }
        });
    }

    private scrollToHighlighted() {
        const list = this.el && this.el.querySelector<HTMLElement>('.select__options');
        const option = list && list.querySelector<HTMLElement>('.select__option.highlighted');
        if (!list || !option) {
            return;
        }
        // Not scrollIntoView, which would also scroll the page
        // Leave room for the search input above the option
        const top = option.offsetTop - (this.searchEl ? this.searchEl.offsetHeight : 0);
        if (top < list.scrollTop) {
            list.scrollTop = top;
        } else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) {
            list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
        }
    }

    private openDropdown() {
        if (this.el && this.searchEl) {
            let offsetParent = this.el.offsetParent as HTMLElement;
            let top = this.el.offsetTop;
            const scrollWindowTop = window.pageYOffset || document.documentElement.scrollTop;

            for (; offsetParent !== null; offsetParent = offsetParent.offsetParent as HTMLElement) {
                top += offsetParent.offsetTop;
            }

            this.setState({
                toTop: (this.el.querySelector('.select__options') as HTMLElement).offsetHeight + top - scrollWindowTop > window.innerHeight,
                opened: true,
                highlighted: Math.max(0, this.getVisibleOptions().findIndex((item) => this.isSelected(item))),
            });
        }
    }

    private select(option: SelectOption) {
        if (this.props.multiSelect) {
            const index = this.state.selected.indexOf(option.value);
            const nextSelected = this.state.selected.slice();
            if (index > -1) {
                nextSelected.splice(index, 1);
            } else {
                nextSelected.push(option.value);
            }
            this.setState({ selected: nextSelected, opened: true });
            if (this.props.onMultiChange) {
                const selectedOptions = normalizeOptions(this.props.options).filter((item) => nextSelected.includes(item.value));
                this.props.onMultiChange(selectedOptions);
            }
        } else {
            this.setState({ selected: [option.value], opened: false, search: '' });
            if (this.props.onChange) {
                this.props.onChange(option);
            }
        }
    }
}
