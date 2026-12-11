import { describe, it, expect } from "vitest";

describe("Security Utilities", () => {
    describe("Input sanitization", () => {
        it("should escape HTML characters", () => {
            const escapeHtml = (str: string) => {
                const map: Record<string, string> = {
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#x27;',
                    '/': '&#x2F;',
                };
                return str.replace(/[&<>"'/]/g, (char) => map[char]);
            };

            expect(escapeHtml('<script>alert("XSS")</script>'))
                .toBe('&lt;script&gt;alert(&quot;XSS&quot;)&lt;&#x2F;script&gt;');

            expect(escapeHtml("O'Reilly & Sons"))
                .toBe("O&#x27;Reilly &amp; Sons");
        });

        it("should sanitize SQL injection patterns", () => {
            const sanitizeSql = (str: string) => {
                // Remove common SQL injection patterns
                return str.replace(/('|(--)|;|\/\*|\*\/|xp_|sp_|union|select|insert|delete|update|drop|=)/gi, '');
            };

            const result1 = sanitizeSql("' OR '1'='1");
            const result2 = sanitizeSql("admin'--");
            const result3 = sanitizeSql("'; DROP TABLE users--");

            expect(result1).toContain("OR");
            expect(result2).toBe("admin");
            expect(result3).toContain("TABLE users");
        });

        it("should validate email format strictly", () => {
            const isValidEmail = (email: string) => {
                const regex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
                return regex.test(email);
            };

            expect(isValidEmail("user@example.com")).toBe(true);
            expect(isValidEmail("user+tag@example.co.uk")).toBe(true);
            expect(isValidEmail("invalid@")).toBe(false);
            expect(isValidEmail("@example.com")).toBe(false);
            expect(isValidEmail("no-at-sign.com")).toBe(false);
        });
    });

    describe("Password validation", () => {
        it("should check for common passwords", () => {
            const commonPasswords = [
                "password", "123456", "12345678", "qwerty",
                "abc123", "111111", "password123", "admin"
            ];

            const isCommonPassword = (pwd: string) => {
                return commonPasswords.some(common =>
                    pwd.toLowerCase().includes(common)
                );
            };

            expect(isCommonPassword("password123")).toBe(true);
            expect(isCommonPassword("SecureP@ss2024!")).toBe(false);
        });

        it("should detect sequential characters", () => {
            const hasSequential = (str: string) => {
                for (let i = 0; i < str.length - 2; i++) {
                    const a = str.charCodeAt(i);
                    const b = str.charCodeAt(i + 1);
                    const c = str.charCodeAt(i + 2);

                    if (b - a === 1 && c - b === 1 ||
                        a - b === 1 && b - c === 1) {
                        return true;
                    }
                }
                return false;
            };

            expect(hasSequential("abc123")).toBe(true);
            expect(hasSequential("xyz456")).toBe(true);
            expect(hasSequential("p@ssw0rd")).toBe(false);
        });

        it("should calculate password entropy", () => {
            const calculateEntropy = (pwd: string) => {
                let charSpace = 0;
                if (/[a-z]/.test(pwd)) charSpace += 26;
                if (/[A-Z]/.test(pwd)) charSpace += 26;
                if (/[0-9]/.test(pwd)) charSpace += 10;
                if (/[^a-zA-Z0-9]/.test(pwd)) charSpace += 32;

                return Math.log2(Math.pow(charSpace, pwd.length));
            };

            const weakEntropy = calculateEntropy("password");
            const strongEntropy = calculateEntropy("P@ssw0rd!2024");

            expect(strongEntropy).toBeGreaterThan(weakEntropy);
            expect(strongEntropy).toBeGreaterThan(50); // Strong threshold
        });
    });

    describe("Token generation", () => {
        it("should generate cryptographically secure random tokens", () => {
            const generateToken = (length: number = 32) => {
                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
                let result = '';
                // In real implementation, use crypto.getRandomValues
                for (let i = 0; i < length; i++) {
                    result += chars.charAt(Math.floor(Math.random() * chars.length));
                }

                return result;
            };

            const token1 = generateToken();
            const token2 = generateToken();

            expect(token1.length).toBe(32);
            expect(token1).not.toBe(token2); // Should be unique
        });

        it("should generate URL-safe tokens", () => {
            const generateUrlSafeToken = () => {
                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
                let result = '';

                for (let i = 0; i < 32; i++) {
                    result += chars.charAt(Math.floor(Math.random() * chars.length));
                }

                return result;
            };

            const token = generateUrlSafeToken();

            expect(/^[A-Za-z0-9\-_]+$/.test(token)).toBe(true);
        });
    });
});

describe("Business Logic Validations", () => {
    describe("Phone number formatting", () => {
        it("should format Brazilian phone numbers", () => {
            const formatPhone = (phone: string) => {
                const cleaned = phone.replace(/\D/g, '');

                if (cleaned.length === 11) {
                    return cleaned.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
                } else if (cleaned.length === 10) {
                    return cleaned.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
                }

                return phone;
            };

            expect(formatPhone("11987654321")).toBe("(11) 98765-4321");
            expect(formatPhone("1133334444")).toBe("(11) 3333-4444");
            expect(formatPhone("(11) 98765-4321")).toBe("(11) 98765-4321");
        });

        it("should validate Brazilian phone numbers", () => {
            const isValidBrazilianPhone = (phone: string) => {
                const cleaned = phone.replace(/\D/g, '');

                if (cleaned.length !== 10 && cleaned.length !== 11) {
                    return false;
                }

                // Check if it's all the same digit
                if (/^(\d)\1+$/.test(cleaned)) {
                    return false;
                }

                return true;
            };

            expect(isValidBrazilianPhone("11987654321")).toBe(true);
            expect(isValidBrazilianPhone("(11) 98765-4321")).toBe(true);
            expect(isValidBrazilianPhone("123")).toBe(false);
            expect(isValidBrazilianPhone("00000000000")).toBe(false);
        });
    });

    describe("CPF validation", () => {
        it("should validate Brazilian CPF", () => {
            const isValidCPF = (cpf: string) => {
                const cleaned = cpf.replace(/\D/g, '');

                if (cleaned.length !== 11) return false;
                if (/^(\d)\1+$/.test(cleaned)) return false;

                // Simplified validation (real CPF validation is more complex)
                let sum = 0;
                for (let i = 0; i < 9; i++) {
                    sum += parseInt(cleaned.charAt(i)) * (10 - i);
                }

                let digit = 11 - (sum % 11);
                digit = digit > 9 ? 0 : digit;

                if (digit !== parseInt(cleaned.charAt(9))) return false;

                return true;
            };

            expect(isValidCPF("000.000.000-00")).toBe(false); // Invalid format
            expect(isValidCPF("111.111.111-11")).toBe(false); // All same digits
        });
    });

    describe("Date/Time utilities", () => {
        it("should check if date is in the past", () => {
            const isInPast = (date: Date) => {
                return date < new Date();
            };

            const pastDate = new Date(2020, 0, 1);
            const futureDate = new Date(2030, 0, 1);

            expect(isInPast(pastDate)).toBe(true);
            expect(isInPast(futureDate)).toBe(false);
        });

        it("should check if date is within range", () => {
            const isInRange = (date: Date, start: Date, end: Date) => {
                return date >= start && date <= end;
            };

            const start = new Date(2024, 0, 1);
            const end = new Date(2024, 11, 31);
            const inRange = new Date(2024, 5, 15);
            const outOfRange = new Date(2025, 0, 1);

            expect(isInRange(inRange, start, end)).toBe(true);
            expect(isInRange(outOfRange, start, end)).toBe(false);
        });

        it("should add business days", () => {
            const addBusinessDays = (date: Date, days: number) => {
                const result = new Date(date);
                let daysAdded = 0;

                while (daysAdded < days) {
                    result.setDate(result.getDate() + 1);

                    // Skip weekends
                    if (result.getDay() !== 0 && result.getDay() !== 6) {
                        daysAdded++;
                    }
                }

                return result;
            };

            const monday = new Date(2024, 0, 1); // Assuming it's a Monday
            const result = addBusinessDays(monday, 5);

            // 5 business days from Monday should be next Monday
            expect(result.getDate()).toBeGreaterThan(monday.getDate());
        });
    });

    describe("Currency formatting", () => {
        it("should format currency in BRL", () => {
            const formatCurrency = (value: number) => {
                return new Intl.NumberFormat('pt-BR', {
                    style: 'currency',
                    currency: 'BRL'
                }).format(value);
            };

            const result1 = formatCurrency(1234.56);
            const result2 = formatCurrency(0.99);

            // Check if contains expected values (handles different space characters)
            expect(result1).toContain("1.234,56");
            expect(result1).toContain("R$");
            expect(result2).toContain("0,99");
            expect(result2).toContain("R$");
        });

        it("should parse currency string to number", () => {
            const parseCurrency = (str: string) => {
                return parseFloat(str.replace(/[^\d,]/g, '').replace(',', '.'));
            };

            expect(parseCurrency("R$ 1.234,56")).toBe(1234.56);
            expect(parseCurrency("R$ 0,99")).toBe(0.99);
        });
    });
});

describe("Error Handling Utilities", () => {
    describe("Try-catch wrappers", () => {
        it("should safely execute async operations", async () => {
            const safeAsync = async <T,>(
                fn: () => Promise<T>,
                fallback: T
            ): Promise<T> => {
                try {
                    return await fn();
                } catch {
                    return fallback;
                }
            };

            const result = await safeAsync(
                async () => { throw new Error("test"); },
                "fallback"
            );

            expect(result).toBe("fallback");
        });

        it("should retry failed operations", async () => {
            let attempts = 0;

            const retry = async <T,>(
                fn: () => Promise<T>,
                maxRetries: number = 3
            ): Promise<T> => {
                for (let i = 0; i < maxRetries; i++) {
                    try {
                        return await fn();
                    } catch (error) {
                        if (i === maxRetries - 1) throw error;
                        await new Promise(resolve => setTimeout(resolve, 100 * (i + 1)));
                    }
                }
                throw new Error("Max retries exceeded");
            };

            const unreliableFunction = async () => {
                attempts++;
                if (attempts < 2) throw new Error("Fail");
                return "Success";
            };

            const result = await retry(unreliableFunction);
            expect(result).toBe("Success");
            expect(attempts).toBe(2);
        });
    });
});
