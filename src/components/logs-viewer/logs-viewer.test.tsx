import * as React from 'react';
import {render} from '@testing-library/react';
import {of} from 'rxjs';
import {LogsViewer} from './logs-viewer';

interface MockLinkMatcher {
    regex: RegExp;
    handler: (event: MouseEvent, uri: string) => void;
    options: {matchIndex?: number};
}

interface MockTerminal {
    write: jest.Mock;
    linkMatchers: MockLinkMatcher[];
}

const mockTerminals: MockTerminal[] = [];

jest.mock('xterm', () => ({
    Terminal: jest.fn().mockImplementation(() => {
        const terminal: any = {
            buffer: {active: {length: 0, getLine: (): null => null}},
            write: jest.fn(),
            reset: jest.fn(),
            open: jest.fn(),
            getSelection: jest.fn(() => ''),
            attachCustomKeyEventHandler: jest.fn(),
            linkMatchers: [] as MockLinkMatcher[],
            registerLinkMatcher: jest.fn((regex: RegExp, handler: (event: MouseEvent, uri: string) => void, options: {matchIndex?: number}) => {
                terminal.linkMatchers.push({regex, handler, options});
                return terminal.linkMatchers.length;
            }),
            deregisterLinkMatcher: jest.fn(),
            loadAddon: jest.fn((addon: {activate(terminal: any): void}) => addon.activate(terminal)),
        };
        mockTerminals.push(terminal);
        return terminal;
    }),
}));

jest.mock('xterm-addon-fit', () => ({
    FitAddon: jest.fn().mockImplementation(() => ({
        activate: jest.fn(),
        fit: jest.fn(),
    })),
}));

describe('LogsViewer', () => {
    beforeEach(() => {
        mockTerminals.length = 0;
    });

    test('makes URLs in logs clickable', () => {
        const url = 'https://example.com/docs';
        render(
            <LogsViewer
                source={{
                    key: 'logs',
                    loadLogs: () => of(`See ${url} for details`),
                    shouldRepeat: () => false,
                }}
            />,
        );

        const terminal = mockTerminals[0];
        const written = terminal.write.mock.calls.map(([value]) => value).join('');
        const matcher = terminal.linkMatchers[0];
        expect(matcher).toBeDefined();
        expect(matcher.regex.exec(written)?.[matcher.options.matchIndex ?? 0]).toBe(url);

        const opened = {opener: window, location: {href: ''}};
        const open = jest.spyOn(window, 'open').mockReturnValue(opened as unknown as Window);
        try {
            matcher.handler({} as MouseEvent, url);
            expect(open).toHaveBeenCalledTimes(1);
        } finally {
            open.mockRestore();
        }
        expect(opened.opener).toBeNull();
        expect(opened.location.href).toBe(url);
    });
});
