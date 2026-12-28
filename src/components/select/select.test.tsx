import * as React from 'react';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import {Select, SelectProps} from './select';

const OPTIONS = ['apple', 'banana', 'cherry'];

const search = () => screen.getByPlaceholderText('Search');
const highlighted = () => document.querySelector('.select__option.highlighted')?.textContent?.trim();
const isOpen = () => document.querySelector('.select__options')!.classList.contains('opened');

async function renderOpened(props: Partial<SelectProps> = {}, wrap = (el: React.ReactElement) => el) {
    const result = render(wrap(<Select options={OPTIONS} {...props} />));
    await userEvent.click(document.querySelector('.select__value')!);
    expect(search()).toHaveFocus();
    return result;
}

describe('Select keyboard navigation', () => {
    test('moves focus to the search input after opening with Tab', async () => {
        render(<Select options={OPTIONS} />);
        await userEvent.tab();
        expect(isOpen()).toBe(true);
        expect(search()).toHaveFocus();
    });

    test('arrows move the highlight and wrap around', async () => {
        await renderOpened();
        expect(highlighted()).toBe('apple');
        await userEvent.keyboard('{ArrowDown}');
        expect(highlighted()).toBe('banana');
        expect(document.getElementById(search().getAttribute('aria-activedescendant')!)).toHaveTextContent('banana');
        await userEvent.keyboard('{ArrowDown}{ArrowDown}');
        expect(highlighted()).toBe('apple');
        await userEvent.keyboard('{ArrowUp}');
        expect(highlighted()).toBe('cherry');
    });

    test('starts from the selected option', async () => {
        await renderOpened({value: 'banana'});
        expect(highlighted()).toBe('banana');
    });

    test('Enter selects, closes, keeps focus and does not submit the form', async () => {
        const onChange = jest.fn();
        const onSubmit = jest.fn((e: React.FormEvent) => e.preventDefault());
        await renderOpened({onChange, id: 'fruit'}, (el) => <form onSubmit={onSubmit}>{el}</form>);
        await userEvent.keyboard('{ArrowDown}{Enter}');
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith({value: 'banana', title: 'banana'});
        expect(onSubmit).not.toHaveBeenCalled();
        expect(isOpen()).toBe(false);
        expect(document.getElementById('fruit')).toHaveFocus();
        await userEvent.keyboard('{ArrowDown}');
        expect(isOpen()).toBe(true);
    });

    test('navigates only the options that match the search', async () => {
        const onChange = jest.fn();
        await renderOpened({onChange});
        await userEvent.keyboard('{ArrowDown}{ArrowDown}an');
        expect(highlighted()).toBe('banana');
        await userEvent.keyboard('{ArrowDown}{Enter}');
        expect(onChange).toHaveBeenCalledWith({value: 'banana', title: 'banana'});
    });

    test('does nothing when no option matches', async () => {
        const onChange = jest.fn();
        await renderOpened({onChange});
        await userEvent.keyboard('zzz{ArrowDown}{ArrowUp}{Enter}');
        expect(onChange).not.toHaveBeenCalled();
        expect(isOpen()).toBe(true);
    });

    test('Escape closes without selecting or reaching document listeners', async () => {
        const onChange = jest.fn();
        const onDocumentKeyDown = jest.fn();
        await renderOpened({onChange});
        document.addEventListener('keydown', onDocumentKeyDown);
        await userEvent.keyboard('{Escape}');
        document.removeEventListener('keydown', onDocumentKeyDown);
        expect(isOpen()).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
        expect(onDocumentKeyDown).not.toHaveBeenCalled();
    });

    test('Tab closes the dropdown and only the focused one is open', async () => {
        render(<div>
            <button>before</button>
            <Select options={OPTIONS} multiSelect={true} />
            <Select options={OPTIONS} />
            <button>after</button>
        </div>);
        const opened = () => Array.from(document.querySelectorAll('.select__options')).map((el) => el.classList.contains('opened'));
        screen.getByText('before').focus();
        await userEvent.tab();
        expect(opened()).toEqual([true, false]);
        await userEvent.tab();
        expect(opened()).toEqual([false, true]);
        await userEvent.tab();
        expect(opened()).toEqual([false, false]);
        expect(screen.getByText('after')).toHaveFocus();
        await userEvent.tab({shift: true});
        expect(opened()).toEqual([false, true]);
        // Going further back is not covered: unlike browsers, user-event picks the Tab target before focus moves on keydown
    });

    test('multi select toggles with Enter, stays open, and continues after a click', async () => {
        const onMultiChange = jest.fn();
        const Controlled = () => {
            const [value, setValue] = React.useState<string[]>([]);
            return <Select options={OPTIONS} multiSelect={true} value={value} onMultiChange={(options) => {
                onMultiChange(options.map((o) => o.value));
                setValue(options.map((o) => o.value));
            }} />;
        };
        render(<Controlled />);
        await userEvent.click(document.querySelector('.select__value')!);
        await userEvent.click(screen.getByText('banana'));
        expect(search()).toHaveFocus();
        await userEvent.keyboard('{ArrowDown}{Enter}');
        expect(onMultiChange).toHaveBeenLastCalledWith(['banana', 'cherry']);
        await userEvent.keyboard('{Enter}');
        expect(onMultiChange).toHaveBeenLastCalledWith(['banana']);
        expect(isOpen()).toBe(true);
    });
});
