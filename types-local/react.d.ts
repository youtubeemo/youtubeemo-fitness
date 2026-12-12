// Lokaler Minimal-Typ-Shim für React (nur für die Offline-Typprüfung ohne @types/react).
// In CI wird stattdessen @types/react verwendet.
declare namespace React {
  type Key = string | number | bigint;
  type ReactNode = ReactElement | string | number | bigint | boolean | null | undefined | Iterable<ReactNode>;
  interface ReactElement {
    type: unknown;
    props: unknown;
    key: Key | null;
  }
  type SetStateAction<S> = S | ((prev: S) => S);
  type Dispatch<A> = (value: A) => void;
  interface RefObject<T> {
    current: T;
  }
  interface Context<T> {
    Provider: (props: { value: T; children?: ReactNode }) => ReactElement;
    _t?: T;
  }
  interface SyntheticEvent<T = Element> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    currentTarget: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    target: any;
    _t?: T;
    preventDefault(): void;
    stopPropagation(): void;
  }
  interface ChangeEvent<T = Element> extends SyntheticEvent<T> {}
  interface FormEvent<T = Element> extends SyntheticEvent<T> {}
  interface KeyboardEvent<T = Element> extends SyntheticEvent<T> {
    key: string;
  }
  interface MouseEvent<T = Element> extends SyntheticEvent<T> {
    clientX: number;
    clientY: number;
  }
  interface PointerEvent<T = Element> extends MouseEvent<T> {}
  interface FocusEvent<T = Element> extends SyntheticEvent<T> {}
  type CSSProperties = Record<string, string | number | undefined>;
  interface DOMAttributes<T> {
    children?: ReactNode;
    key?: Key | null;
    ref?: unknown;
    onClick?: (e: MouseEvent<T>) => void;
    onChange?: (e: ChangeEvent<T>) => void;
    onBlur?: (e: FocusEvent<T>) => void;
    onFocus?: (e: FocusEvent<T>) => void;
    onKeyDown?: (e: KeyboardEvent<T>) => void;
    onSubmit?: (e: FormEvent<T>) => void;
    onPointerMove?: (e: PointerEvent<T>) => void;
    onPointerLeave?: (e: PointerEvent<T>) => void;
    onPointerEnter?: (e: PointerEvent<T>) => void;
    className?: string;
    style?: CSSProperties;
    id?: string;
    role?: string;
    title?: string;
    tabIndex?: number;
    hidden?: boolean;
    [attr: `aria-${string}`]: unknown;
    [attr: `data-${string}`]: unknown;
  }
  interface InputLike {
    value: string;
    checked: boolean;
    files: FileList | null;
    select(): void;
    blur(): void;
  }
  function createContext<T>(v: T): Context<T>;
  function useContext<T>(c: Context<T>): T;
  function useState<S>(init: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
  function useState<S = undefined>(): [S | undefined, Dispatch<SetStateAction<S | undefined>>];
  function useEffect(fn: () => void | (() => void), deps?: readonly unknown[]): void;
  function useMemo<T>(fn: () => T, deps: readonly unknown[]): T;
  function useCallback<T extends (...a: never[]) => unknown>(fn: T, deps: readonly unknown[]): T;
  function useRef<T>(v: T): RefObject<T>;
  function useRef<T>(v: T | null): RefObject<T | null>;
  function useRef<T = undefined>(): RefObject<T | undefined>;
  function useId(): string;
  const StrictMode: (p: { children?: ReactNode }) => ReactElement;
  interface SVGAttributes<T> extends DOMAttributes<T> {
    [attr: string]: unknown;
  }
  type FC<P = {}> = (props: P) => ReactNode;
  type ComponentType<P = {}> = FC<P>;
  namespace JSX {
    type Element = ReactElement;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    type ElementType = string | ((props: any) => ReactNode);
    interface ElementChildrenAttribute {
      children: {};
    }
    interface IntrinsicAttributes {
      key?: Key | null;
    }
    interface IntrinsicElements {
      [tag: string]: DOMAttributes<HTMLElement & SVGElement & HTMLInputElement & HTMLSelectElement & HTMLTextAreaElement & HTMLFormElement> & Record<string, unknown>;
    }
  }
}
declare module 'react' {
  export = React;
}
declare module 'react/jsx-runtime' {
  export namespace JSX {
    type Element = React.JSX.Element;
    type ElementChildrenAttribute = React.JSX.ElementChildrenAttribute;
    type IntrinsicAttributes = React.JSX.IntrinsicAttributes;
    type IntrinsicElements = React.JSX.IntrinsicElements;
    type ElementType = React.JSX.ElementType;
  }
  export function jsx(...a: unknown[]): React.JSX.Element;
  export function jsxs(...a: unknown[]): React.JSX.Element;
  export const Fragment: unknown;
}
declare module 'react-dom/client' {
  export function createRoot(el: Element): { render(node: React.ReactNode): void };
}
