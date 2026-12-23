-- ARTech Pharmacy Management System - Microsoft SQL Server (T-SQL) Schema
-- Compatible with SQL Server 2019 / 2022 / Express / Azure SQL
-- Supports multi-client installations via separate database per client OR shared DB using ClientKey.

IF NOT EXISTS (SELECT * FROM sys.databases WHERE name = N'ARTechPharmacyDB')
BEGIN
    CREATE DATABASE [ARTechPharmacyDB];
END
GO

USE [ARTechPharmacyDB];
GO

-- 1. Clients / Workspaces (multi-tenant or single-branch root)
IF OBJECT_ID(N'dbo.Workspaces', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Workspaces (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        ClientKey       NVARCHAR(64) NOT NULL UNIQUE,
        StoreNameAr     NVARCHAR(200) NOT NULL DEFAULT N'صيدلية ARTech الحديثة',
        StoreNameEn     NVARCHAR(200) NOT NULL DEFAULT N'ARTech Modern Pharmacy',
        StateJson       NVARCHAR(MAX) NOT NULL,
        Version         INT NOT NULL DEFAULT 1,
        UpdatedByEmail  NVARCHAR(255) NOT NULL DEFAULT N'',
        UpdatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

-- 2. Application Users
IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Users (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId     INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        UserCode        NVARCHAR(64) NOT NULL,
        FullName        NVARCHAR(200) NOT NULL,
        Email           NVARCHAR(255) NOT NULL,
        PasswordHash    NVARCHAR(512) NULL,
        RoleCode        NVARCHAR(64) NOT NULL DEFAULT N'cashier',
        BranchName      NVARCHAR(200) NOT NULL DEFAULT N'الفرع الرئيسي',
        IsActive        BIT NOT NULL DEFAULT 1,
        LastLoginAt     DATETIME2 NULL,
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT UQ_Users_Workspace_Email UNIQUE (WorkspaceId, Email)
    );
END
GO

-- 3. Products Catalog
IF OBJECT_ID(N'dbo.Products', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Products (
        Id                  INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId         INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        ProductCode         NVARCHAR(64) NOT NULL,
        Barcode             NVARCHAR(100) NOT NULL,
        NameAr              NVARCHAR(300) NOT NULL,
        NameEn              NVARCHAR(300) NULL,
        CategoryName        NVARCHAR(150) NULL,
        ActiveIngredient    NVARCHAR(200) NULL,
        Manufacturer        NVARCHAR(200) NULL,
        BaseUnit            NVARCHAR(80) NOT NULL DEFAULT N'علبة',
        PurchasePrice       DECIMAL(18,2) NOT NULL DEFAULT 0,
        SalePrice           DECIMAL(18,2) NOT NULL DEFAULT 0,
        StockQty            DECIMAL(18,3) NOT NULL DEFAULT 0,
        ReorderLevel        DECIMAL(18,3) NOT NULL DEFAULT 5,
        TaxRate             DECIMAL(6,2) NOT NULL DEFAULT 0,
        ShelfLocation       NVARCHAR(100) NULL,
        RequiresRx          BIT NOT NULL DEFAULT 0,
        IsColdChain         BIT NOT NULL DEFAULT 0,
        IsControlled        BIT NOT NULL DEFAULT 0,
        UpdatedAt           DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT UQ_Products_Workspace_Code UNIQUE (WorkspaceId, ProductCode)
    );
    CREATE INDEX IX_Products_Barcode ON dbo.Products (WorkspaceId, Barcode);
END
GO

-- 4. Product Batches (for FEFO expiry enforcement)
IF OBJECT_ID(N'dbo.ProductBatches', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ProductBatches (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        ProductId       INT NOT NULL FOREIGN KEY REFERENCES dbo.Products(Id) ON DELETE CASCADE,
        BatchNumber     NVARCHAR(100) NOT NULL,
        ProductionDate  DATE NULL,
        ExpiryDate      DATE NOT NULL,
        Quantity        DECIMAL(18,3) NOT NULL DEFAULT 0,
        PurchasePrice   DECIMAL(18,2) NOT NULL DEFAULT 0,
        SalePrice       DECIMAL(18,2) NULL,
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_ProductBatches_FEFO ON dbo.ProductBatches (ProductId, ExpiryDate, Quantity);
END
GO

-- 5. Customers & Suppliers
IF OBJECT_ID(N'dbo.Customers', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Customers (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId     INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        CustomerCode    NVARCHAR(64) NOT NULL,
        FullName        NVARCHAR(200) NOT NULL,
        Phone           NVARCHAR(50) NULL,
        Email           NVARCHAR(255) NULL,
        InsuranceName   NVARCHAR(200) NULL,
        BalanceDue      DECIMAL(18,2) NOT NULL DEFAULT 0,
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF OBJECT_ID(N'dbo.Suppliers', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Suppliers (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId     INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        SupplierCode    NVARCHAR(64) NOT NULL,
        CompanyName     NVARCHAR(200) NOT NULL,
        ContactName     NVARCHAR(200) NULL,
        Phone           NVARCHAR(50) NULL,
        BalanceDue      DECIMAL(18,2) NOT NULL DEFAULT 0,
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

-- 6. Shifts
IF OBJECT_ID(N'dbo.Shifts', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Shifts (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId     INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        UserId          INT NULL FOREIGN KEY REFERENCES dbo.Users(Id) ON DELETE SET NULL,
        Status          NVARCHAR(20) NOT NULL DEFAULT N'open',
        OpeningCash     DECIMAL(18,2) NOT NULL DEFAULT 0,
        ClosingCash     DECIMAL(18,2) NULL,
        ExpectedCash    DECIMAL(18,2) NULL,
        OpenedAt        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        ClosedAt        DATETIME2 NULL
    );
END
GO

-- 7. Sales Invoices & Items
IF OBJECT_ID(N'dbo.Sales', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Sales (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId     INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        InvoiceNumber   NVARCHAR(64) NOT NULL,
        CustomerId      INT NULL FOREIGN KEY REFERENCES dbo.Customers(Id) ON DELETE SET NULL,
        ShiftId         INT NULL FOREIGN KEY REFERENCES dbo.Shifts(Id) ON DELETE SET NULL,
        PaymentMethod   NVARCHAR(64) NOT NULL,
        Subtotal        DECIMAL(18,2) NOT NULL DEFAULT 0,
        Discount        DECIMAL(18,2) NOT NULL DEFAULT 0,
        TaxAmount       DECIMAL(18,2) NOT NULL DEFAULT 0,
        Total           DECIMAL(18,2) NOT NULL DEFAULT 0,
        CashierName     NVARCHAR(200) NOT NULL,
        IssuedAt        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT UQ_Sales_Invoice UNIQUE (WorkspaceId, InvoiceNumber)
    );
END
GO

IF OBJECT_ID(N'dbo.SaleItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.SaleItems (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        SaleId          INT NOT NULL FOREIGN KEY REFERENCES dbo.Sales(Id) ON DELETE CASCADE,
        ProductId       INT NULL FOREIGN KEY REFERENCES dbo.Products(Id) ON DELETE SET NULL,
        BatchNumber     NVARCHAR(100) NULL,
        ExpiryDate      DATE NULL,
        ProductName     NVARCHAR(300) NOT NULL,
        Qty             DECIMAL(18,3) NOT NULL,
        UnitPrice       DECIMAL(18,2) NOT NULL,
        LineTotal       DECIMAL(18,2) NOT NULL,
        Note            NVARCHAR(300) NULL
    );
END
GO

-- 8. Purchases & Items
IF OBJECT_ID(N'dbo.Purchases', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Purchases (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId     INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        InvoiceNumber   NVARCHAR(64) NOT NULL,
        SupplierRef     NVARCHAR(100) NULL,
        SupplierId      INT NULL FOREIGN KEY REFERENCES dbo.Suppliers(Id) ON DELETE SET NULL,
        Subtotal        DECIMAL(18,2) NOT NULL DEFAULT 0,
        Discount        DECIMAL(18,2) NOT NULL DEFAULT 0,
        TaxAmount       DECIMAL(18,2) NOT NULL DEFAULT 0,
        Total           DECIMAL(18,2) NOT NULL DEFAULT 0,
        PaidAmount      DECIMAL(18,2) NOT NULL DEFAULT 0,
        Notes           NVARCHAR(500) NULL,
        IssuedAt        DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF OBJECT_ID(N'dbo.PurchaseItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PurchaseItems (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        PurchaseId      INT NOT NULL FOREIGN KEY REFERENCES dbo.Purchases(Id) ON DELETE CASCADE,
        ProductId       INT NULL FOREIGN KEY REFERENCES dbo.Products(Id) ON DELETE SET NULL,
        BatchNumber     NVARCHAR(100) NULL,
        ProductionDate  DATE NULL,
        ExpiryDate      DATE NULL,
        Qty             DECIMAL(18,3) NOT NULL,
        UnitCost        DECIMAL(18,2) NOT NULL,
        LineTotal       DECIMAL(18,2) NOT NULL
    );
END
GO

-- 9. Simple Accounting Tables (Expenses, Other Revenues, Payrolls, Fixed Assets)
IF OBJECT_ID(N'dbo.Expenses', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Expenses (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId     INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        Category        NVARCHAR(150) NOT NULL,
        Title           NVARCHAR(250) NOT NULL,
        Amount          DECIMAL(18,2) NOT NULL,
        ExpenseDate     DATE NOT NULL,
        Notes           NVARCHAR(500) NULL,
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF OBJECT_ID(N'dbo.OtherRevenues', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.OtherRevenues (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId     INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        Category        NVARCHAR(150) NOT NULL,
        Title           NVARCHAR(250) NOT NULL,
        Amount          DECIMAL(18,2) NOT NULL,
        RevenueDate     DATE NOT NULL,
        Notes           NVARCHAR(500) NULL,
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF OBJECT_ID(N'dbo.Payrolls', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Payrolls (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId     INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        EmployeeName    NVARCHAR(200) NOT NULL,
        JobTitle        NVARCHAR(150) NULL,
        PeriodMonth     NVARCHAR(20) NOT NULL,
        BaseSalary      DECIMAL(18,2) NOT NULL DEFAULT 0,
        Bonus           DECIMAL(18,2) NOT NULL DEFAULT 0,
        Deductions      DECIMAL(18,2) NOT NULL DEFAULT 0,
        NetSalary       DECIMAL(18,2) NOT NULL DEFAULT 0,
        Status          NVARCHAR(20) NOT NULL DEFAULT N'paid',
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF OBJECT_ID(N'dbo.FixedAssets', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.FixedAssets (
        Id                  INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId         INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        AssetName           NVARCHAR(250) NOT NULL,
        PurchaseDate        DATE NOT NULL,
        PurchaseCost        DECIMAL(18,2) NOT NULL,
        SalvageValue        DECIMAL(18,2) NOT NULL DEFAULT 0,
        UsefulLifeYears     INT NOT NULL DEFAULT 5,
        AnnualDepreciation  DECIMAL(18,2) NOT NULL DEFAULT 0,
        CreatedAt           DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

-- 10. Audit Log
IF OBJECT_ID(N'dbo.WorkspaceAudit', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.WorkspaceAudit (
        Id              INT IDENTITY(1,1) PRIMARY KEY,
        WorkspaceId     INT NOT NULL FOREIGN KEY REFERENCES dbo.Workspaces(Id) ON DELETE CASCADE,
        ActorEmail      NVARCHAR(255) NOT NULL,
        Action          NVARCHAR(150) NOT NULL,
        Module          NVARCHAR(100) NOT NULL,
        Details         NVARCHAR(500) NULL,
        CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_WorkspaceAudit_CreatedAt ON dbo.WorkspaceAudit (WorkspaceId, CreatedAt DESC);
END
GO
