"use client";

import { useEffect, useRef } from "react";
import type { StorefrontProduct } from "../domain/models";
import { StorefrontProductDetail } from "./storefront-product-detail";

interface StorefrontProductDialogProps {
  product: StorefrontProduct;
  onClose: () => void;
}

export function StorefrontProductDialog({
  product,
  onClose,
}: StorefrontProductDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open && typeof dialog.showModal === "function") {
      dialog.showModal();
    } else if (!dialog.open) {
      dialog.setAttribute("open", "");
    }
  }, []);

  function closeDialog() {
    const dialog = dialogRef.current;
    if (dialog && typeof dialog.close === "function") {
      dialog.close();
    } else {
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="product-detail-dialog"
      aria-modal="true"
      aria-labelledby={`product-dialog-heading-${product.id}`}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <div className="product-detail-dialog__toolbar">
        <span>Illustrative preview · no commercial activity</span>
        <button
          className="product-detail-dialog__close"
          type="button"
          onClick={closeDialog}
        >
          Close details
        </button>
      </div>
      <StorefrontProductDetail
        product={product}
        headingId={`product-dialog-heading-${product.id}`}
      />
    </dialog>
  );
}
