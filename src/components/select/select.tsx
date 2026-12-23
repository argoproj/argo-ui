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

function normalizeOptions(options: Array<SelectOption | string>) {
    return options.map((item) => typeof item === 'string' ? ({ value: item, title: item }) : item);
}

/**
 * Decides whether the options list should open above the select instead of below it.
 *
 * The position is read with getBoundingClientRect so CSS transforms (e.g. the popup's `translateY(-50%)`)
 * and scrolled containers are taken into account. The list opens upwards only when it does not fit below
 * and does fit above inside every clipping ancestor: content pushed above the top edge of a scroll container
 * cannot be scrolled into view, so the first options (and the search box) would be unreachable.
 */
export function shouldOpenToTop(el: HTMLElement, optionsHeight: number): boolean {
    const rect = el.getBoundingClientRect();
    let visibleTop = 0;
    let visibleBottom = window.innerHeight;
    for (let parent = el.parentElement; parent && parent !== document.body && parent !== document.documentElement; parent = parent.parentElement) {
        const overflowY = window.getComputedStyle(parent).overflowY;
        if (overflowY === 'visible') {
            continue;
        }
        const parentRect = parent.getBoundingClientRect();
        visibleTop = Math.max(visibleTop, parentRect.top);
        // content below a scroll container can still be scrolled to; only non-scrollable ancestors cut it off
        if (overflowY === 'hidden' || overflowY === 'clip') {
            visibleBottom = Math.min(visibleBottom, parentRect.bottom);
        }
    }
    const fitsBelow = rect.top + optionsHeight <= visibleBottom;
    const fitsAbove = rect.bottom - optionsHeight >= visibleTop;
    return !fitsBelow && fitsAbove;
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
    private subscription: Subscription | null = null;

    public constructor(props: SelectProps) {
        super(props);
        this.state = { opened: false, search: '', selected: [], toTop: false };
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

    public render() {
        let options = normalizeOptions(this.props.options);
        const selectedOptions = options.filter((item) => this.state.selected.includes(item.value));
        if (this.state.search) {
            options = options.filter((item) => item.title.toLocaleLowerCase().includes(this.state.search.toLocaleLowerCase()));
        }
        return (
            <div className='select' ref={(el) => {
                if (el) {
                    this.el = el;
                }
            }}>
                {!this.state.opened && <input id={this.props.id} className='select__focus-receiver' type='text' onFocus={() => this.openDropdown()}/>}
                <div className='select__value' onClick={() => this.openDropdown()}>
                    {selectedOptions.length > 0 ? selectedOptions.map((item) => item.title).join(', ') : this.props.placeholder || ''}
                    <div className='select__value-arrow'><i className='argo-icon-expand-arrow'/></div>
                </div>
                <div className={classNames('select__options', { 'opened': this.state.opened, 'to-top': this.state.toTop })}>
                    <input className='select__search' type='text' placeholder='Search' value={this.state.search}
                        onChange={(event) => this.onSearchChange(event)} ref={(el) => {
                            if (el) {
                                this.searchEl = el;
                            }
                        }} />
                    {options.map((option) => (
                        <div key={option.value}
                                className={classNames('select__option', { selected: this.isSelected(option) })}
                                onClick={() => this.select(option)}>
                            {this.props.multiSelect && <Checkbox checked={this.isSelected(option)}/>} <span>
                                {option.title}
                            </span>
                        </div>
                    ))}
                    {options.length === 0 && <div className='select__empty'>No results</div>}
                </div>
            </div>
        );
    }

    private isSelected(option: SelectOption) {
        return !!this.state.selected.includes(option.value);
    }

    private onSearchChange(event: React.ChangeEvent<HTMLInputElement>) {
        this.setState({ search: event.target.value });
    }

    private openDropdown() {
        if (this.el && this.searchEl) {
            const optionsHeight = (this.el.querySelector('.select__options') as HTMLElement).offsetHeight;
            this.setState({
                toTop: shouldOpenToTop(this.el, optionsHeight),
                opened: true,
            });

            setTimeout(() => this.searchEl && this.searchEl.focus(), 1000);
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
