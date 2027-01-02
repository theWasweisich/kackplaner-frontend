import {createContext, useContext, useEffect, useRef, useState} from "react";
import * as React from "react";

interface ConfirmOptions {
    title?: string;
    message?: string;
    confirmText?: string;
    cancelText?: string;
}

interface DialogState extends ConfirmOptions {
    isOpen: boolean;
    resolve: ((value: boolean) => void) | null;
}

type ConfirmFunction = (options?: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFunction | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
    const [dialogConfig, setDialogConfig] = useState<DialogState>({
        isOpen: false,
        title: '',
        message: '',
        confirmText: 'Confirm',
        cancelText: 'Cancel',
        resolve: null,
    });

    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (dialogConfig.isOpen && !dialog.open) {
            dialog.showModal();
        } else if (!dialogConfig.isOpen && dialog.open) {
            dialog.close();
        }
    }, [dialogConfig.isOpen]);

    const confirm = (options?: ConfirmOptions): Promise<boolean> => {
        return new Promise<boolean>((resolve) => {
            setDialogConfig({
                isOpen: true,
                title: options?.title || dialogConfig.title,
                message: options?.message || dialogConfig.message,
                confirmText: options?.confirmText || dialogConfig.confirmText,
                cancelText: options?.cancelText || dialogConfig.cancelText,
                resolve: resolve
            });
        })
    }

    const handleAction = (result: boolean) => {
        if (dialogConfig.resolve) {
            dialogConfig.resolve(result);
        }
        setDialogConfig(prevState => ({ ...prevState, isOpen: false, resolve: null }));
    }

    const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        const rect = dialog.getBoundingClientRect();
        const isClickOutside =
            e.clientX > rect.right ||
            e.clientX < rect.left ||
            e.clientY > rect.bottom ||
            e.clientY < rect.top;

        if (isClickOutside) handleAction(false);
    }

    return (
        <ConfirmContext.Provider value={confirm}>
            {children}

            <dialog
                ref={dialogRef}
                onClick={handleBackdropClick}
                onCancel={e => {
                    e.preventDefault();
                    handleAction(false);
                }}
            >
                <h3>{dialogConfig.title}</h3>
                <p>{dialogConfig.message}</p>
                <div>
                    <button onClick={e => handleAction(false)}>
                        {dialogConfig.cancelText}
                    </button>
                    <button onClick={e => handleAction(true)}>
                        {dialogConfig.confirmText}
                    </button>
                </div>
            </dialog>
        </ConfirmContext.Provider>
    )
}

export function useConfirm(): ConfirmFunction {
    const context = useContext(ConfirmContext);
    if (!context) throw new Error('useConfirm must be called within ConfirmProvider');
    return context;
}