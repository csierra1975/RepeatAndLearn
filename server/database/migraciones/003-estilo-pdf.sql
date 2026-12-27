-- The look of the PDF documents each person exports.
ALTER TABLE users ADD COLUMN pdf_style text NOT NULL DEFAULT 'clasico';
