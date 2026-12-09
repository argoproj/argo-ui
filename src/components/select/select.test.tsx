import * as React from 'react';
import {render} from '@testing-library/react';
import {fireEvent} from '@testing-library/dom';
import '@testing-library/jest-dom';
import {Select, shouldOpenToTop} from './select';

function rect(top: number, bottom: number): DOMRect {
    return {top, bottom, left: 0, right: 100, width: 100, height: bottom - top, x: 0, y: top, toJSON: () => ({})} as DOMRect;
}

// select element inside a scroll container, like the select inside the argo-ui popup (overflow: auto, translateY(-50%))
function setup(selectRect: DOMRect, containerRect: DOMRect, containerOverflow = 'auto') {
    const container = document.createElement('div');
    container.style.overflowY = containerOverflow;
    const el = document.createElement('div');
    container.appendChild(el);
    document.body.appendChild(container);
    jest.spyOn(container, 'getBoundingClientRect').mockReturnValue(containerRect);
    jest.spyOn(el, 'getBoundingClientRect').mockReturnValue(selectRect);
    return el;
}

beforeEach(() => {
    document.body.innerHTML = '';
    Object.defineProperty(window, 'innerHeight', {configurable: true, value: 988});
});

afterEach(() => jest.restoreAllMocks());

test('opens downwards when the list fits below', () => {
    // select in the middle of a centered popup: 500 + 320 < 988
    const el = setup(rect(500, 540), rect(333, 735));
    expect(shouldOpenToTop(el, 320)).toBe(false);
});

test('opens downwards when opening upwards would be cut off by a scroll container', () => {
    // does not fit below the viewport (700 + 320 > 988), and above it would cross the container top (740 - 320 < 500)
    const el = setup(rect(700, 740), rect(500, 960));
    expect(shouldOpenToTop(el, 320)).toBe(false);
});

test('opens upwards when it does not fit below but fits above', () => {
    const el = setup(rect(800, 840), rect(100, 960));
    expect(shouldOpenToTop(el, 320)).toBe(true);
});

test('treats a non-scrollable clipping ancestor bottom as the limit', () => {
    // fits in the viewport, but an overflow: hidden ancestor ends at 700
    const el = setup(rect(500, 540), rect(100, 700), 'hidden');
    expect(shouldOpenToTop(el, 320)).toBe(true);
});

test('Select keeps every option reachable inside a scroll container', () => {
    const options = ['release/2026.12.11', 'develop', 'qa'];
    const {container} = render(<Select options={options} onChange={() => null} />);
    fireEvent.click(container.querySelector('.select__value'));
    const list = container.querySelector('.select__options');
    expect(list).toHaveClass('opened');
    expect(list).not.toHaveClass('to-top');
    expect(list.querySelectorAll('.select__option')).toHaveLength(3);
});
