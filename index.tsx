import React, { useState, useCallback, useEffect, createContext, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Moon, Sun, Copy, Check, Download, X } from 'lucide-react';
import { Slot } from '@radix-ui/react-slot';
import * as ToastPrimitives from '@radix-ui/react-toast';
import { cva, type VariantProps } from 'class-variance-authority';
import CodeMirror from '@uiw/react-codemirror';
import { json } from '@codemirror/lang-json';
import { githubDark, githubLight } from '@uiw/codemirror-theme-github';

// --- UTILS ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- HOOKS ---
function useCopyToClipboard() {
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
      return true;
    } catch (error) {
      setCopiedText(null);
      return false;
    }
  };
  return { copiedText, copy };
}

// --- THEME ---
type Theme = 'dark' | 'light';
type ThemeContextType = { theme: Theme; toggleTheme: () => void };
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    const isDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    setTheme(isDarkMode ? 'dark' : 'light');
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prevTheme) => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

// --- UI COMPONENTS ---

// Button
const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline: 'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: { default: 'h-10 px-4 py-2', sm: 'h-9 rounded-md px-3', lg: 'h-11 rounded-md px-8', icon: 'h-10 w-10' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
);
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> { asChild?: boolean }
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
});
Button.displayName = 'Button';

// Toast
const ToastProvider = ToastPrimitives.Provider;
const ToastViewport = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Viewport>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Viewport ref={ref} className={cn('ToastViewport', className)} {...props} />
));
ToastViewport.displayName = ToastPrimitives.Viewport.displayName;

const Toast = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Root>
>(({ className, ...props }, ref) => {
  return <ToastPrimitives.Root ref={ref} className={cn('ToastRoot', className)} {...props} />;
});
Toast.displayName = ToastPrimitives.Root.displayName;

const ToastTitle = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Title>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Title>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Title ref={ref} className={cn('ToastTitle', className)} {...props} />
));
ToastTitle.displayName = ToastPrimitives.Title.displayName;

const ToastDescription = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Description>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Description>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Description ref={ref} className={cn('ToastDescription', className)} {...props} />
));
ToastDescription.displayName = ToastPrimitives.Description.displayName;

// useToast Hook
type ToastProps = React.ComponentPropsWithoutRef<typeof Toast>;
type ToasterToast = ToastProps & { id: string; title?: React.ReactNode; description?: React.ReactNode; };
const reducer = (state: { toasts: ToasterToast[] }, action: { type: string; toast?: any; toastId?: string }) => {
  switch (action.type) {
    case 'ADD_TOAST': return { ...state, toasts: [action.toast, ...state.toasts] };
    case 'REMOVE_TOAST': return { ...state, toasts: state.toasts.filter(t => t.id !== action.toastId) };
    default: return state;
  }
};
const listeners: Array<(state: { toasts: ToasterToast[] }) => void> = [];
let memoryState: { toasts: ToasterToast[] } = { toasts: [] };
function dispatch(action: any) {
  memoryState = reducer(memoryState, action);
  listeners.forEach(listener => listener(memoryState));
}
let count = 0;
function genId() { return (count++).toString(); }
function toast(props: Omit<ToasterToast, 'id'>) {
  const id = genId();
  dispatch({ type: 'ADD_TOAST', toast: { ...props, id } });
  setTimeout(() => dispatch({ type: 'REMOVE_TOAST', toastId: id }), 3000);
}
function useToast() {
  const [state, setState] = useState(memoryState);
  useEffect(() => {
    listeners.push(setState);
    return () => {
      const index = listeners.indexOf(setState);
      if (index > -1) listeners.splice(index, 1);
    };
  }, [state]);
  return { ...state, toast };
}

// Toaster
function Toaster() {
  const { toasts } = useToast();
  return (
    <ToastProvider>
      {toasts.map(({ id, title, description, ...props }) => (
        <Toast key={id} {...props}>
          <div className="grid gap-1">
            {title && <ToastTitle>{title}</ToastTitle>}
            {description && <ToastDescription>{description}</ToastDescription>}
          </div>
        </Toast>
      ))}
      <ToastViewport />
    </ToastProvider>
  );
}

// --- SHARED COMPONENTS ---

// ThemeToggle
function ThemeToggle() {
  const { toggleTheme } = useTheme();
  return (
    <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
      <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
    </Button>
  );
}

// SiteHeader
function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 max-w-screen-2xl items-center mx-auto px-4">
        <a href="/" className="mr-6 flex items-center space-x-2">
          <span className="font-bold">ToolKitty</span>
        </a>
        <div className="flex flex-1 items-center justify-end">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

// CopyButton
function CopyButton({ value, copyMessage = 'Copied to clipboard!', ...props }: { value: string; copyMessage?: string } & ButtonProps) {
  const { toast } = useToast();
  const { copy } = useCopyToClipboard();
  const [hasCopied, setHasCopied] = useState(false);

  const handleCopy = () => {
    copy(value).then(() => {
      setHasCopied(true);
      toast({ title: copyMessage });
      setTimeout(() => setHasCopied(false), 2000);
    });
  };

  return (
    <Button variant="outline" size="sm" onClick={handleCopy} {...props}>
      {hasCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
    </Button>
  );
}

// DownloadButton
function DownloadButton({ content, filename, mimeType = 'text/plain', ...props }: { content: string; filename: string; mimeType?: string } & ButtonProps) {
  const handleDownload = () => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
  return <Button variant="outline" size="sm" onClick={handleDownload} {...props}><Download className="h-4 w-4" /></Button>;
}

// --- TOOL: JSON Formatter ---

const exampleJSON = `{
  "name": "ToolKitty",
  "version": "0.1.0",
  "private": true,
  "dependencies": {
    "next": "14.2.5",
    "react": "^18"
  }
}`;
type ValidationStatus = 'valid' | 'invalid' | 'idle';

function JSONFormatterClient() {
  const [value, setValue] = useState(exampleJSON);
  const [validationStatus, setValidationStatus] = useState<ValidationStatus>('valid');
  const [errorMessage, setErrorMessage] = useState('');
  const { theme } = useTheme();

  const validateJSON = useCallback((jsonString: string) => {
    if (!jsonString.trim()) {
      setValidationStatus('idle');
      setErrorMessage('');
      return;
    }
    try {
      JSON.parse(jsonString);
      setValidationStatus('valid');
      setErrorMessage('');
    } catch (e: any) {
      setValidationStatus('invalid');
      setErrorMessage(`Invalid JSON: ${e.message}`);
    }
  }, []);

  useEffect(() => { validateJSON(value); }, [value, validateJSON]);
  
  const handleFormat = () => {
    if (validationStatus === 'valid' && value.trim()) setValue(JSON.stringify(JSON.parse(value), null, 2));
  };
  const handleMinify = () => {
    if (validationStatus === 'valid' && value.trim()) setValue(JSON.stringify(JSON.parse(value)));
  };
  const handleClear = () => setValue('');
  const canBeModified = validationStatus === 'valid' && value.trim() !== '';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 flex-wrap">
        <Button onClick={handleFormat} disabled={!canBeModified}>Format</Button>
        <Button onClick={handleMinify} variant="secondary" disabled={!canBeModified}>Minify</Button>
        <Button onClick={handleClear} variant="outline">Clear</Button>
        <div className="flex-grow" />
        <CopyButton value={value} disabled={!value} />
        <DownloadButton content={value} filename="data.json" mimeType="application/json" disabled={!value} />
      </div>
      <div className="w-full border rounded-md overflow-hidden">
        <CodeMirror
          value={value}
          height="500px"
          extensions={[json()]}
          onChange={setValue}
          theme={theme === 'dark' ? githubDark : githubLight}
          basicSetup={{ lineNumbers: true, tabSize: 2, foldGutter: true }}
        />
      </div>
      {validationStatus === 'invalid' && <p className="text-sm text-red-600 font-mono bg-red-500/10 p-2 rounded-md">{errorMessage}</p>}
      {validationStatus === 'valid' && value.trim() && <p className="text-sm text-green-600 dark:text-green-400 font-mono bg-green-500/10 p-2 rounded-md">✓ Valid JSON</p>}
    </div>
  );
}

// --- APP ---

function App() {
  return (
    <ThemeProvider>
      <div className="relative flex min-h-screen flex-col bg-background">
        <SiteHeader />
        <main className="flex-1">
            <div className="container mx-auto py-8 px-4">
                <div className="mb-4">
                    <h1 className="text-3xl font-bold">JSON Formatter & Validator</h1>
                    <p className="text-muted-foreground">
                        Paste your JSON below to format, minify, or validate it.
                    </p>
                </div>
                <JSONFormatterClient />
            </div>
        </main>
      </div>
      <Toaster />
    </ThemeProvider>
  );
}

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<App />);