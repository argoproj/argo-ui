import * as React from 'react';
import {render} from '@testing-library/react';
import '@testing-library/jest-dom';
import {Autocomplete} from './autocomplete';

type Registration = {target: string; type: string; listener: EventListenerOrEventListenerObject; capture: boolean};

const capture = (options?: boolean | EventListenerOptions) => (typeof options === 'boolean' ? options : !!options?.capture);

describe('v2 Autocomplete', () => {
    test('removes every document and window listener it adds when it unmounts', () => {
        const live: Registration[] = [];
        const spies: jest.SpyInstance[] = [];
        const targets: Array<[string, EventTarget]> = [
            ['document', document],
            ['window', window],
        ];
        for (const [name, target] of targets) {
            const add = target.addEventListener.bind(target);
            const remove = target.removeEventListener.bind(target);
            spies.push(
                jest
                    .spyOn(target, 'addEventListener')
                    .mockImplementation((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
                        live.push({target: name, type, listener, capture: capture(options)});
                        add(type, listener, options);
                    }),
                jest
                    .spyOn(target, 'removeEventListener')
                    .mockImplementation((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
                        // the browser only removes a listener registered with the same type, function and capture flag
                        const i = live.findIndex((r) => r.target === name && r.type === type && r.listener === listener && r.capture === capture(options));
                        if (i >= 0) {
                            live.splice(i, 1);
                        }
                        remove(type, listener, options);
                    }),
            );
        }
        try {
            const {unmount} = render(<Autocomplete items={['apple', 'banana']} value='' onChange={() => undefined} />);
            // React DOM itself adds a 'selectionchange' listener to the document once and keeps it
            const own = () => live.filter((r) => r.type !== 'selectionchange').map((r) => `${r.target} ${r.type}${r.capture ? ' (capture)' : ''}`);
            expect(own().length).toBeGreaterThan(0);
            unmount();
            expect(own()).toEqual([]);
        } finally {
            spies.forEach((s: jest.SpyInstance) => s.mockRestore());
        }
    });
});
