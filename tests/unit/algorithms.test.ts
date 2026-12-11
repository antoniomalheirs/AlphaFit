import { describe, it, expect } from "vitest";

describe("Complex Data Transformations", () => {
    describe("Nested object manipulation", () => {
        it("should flatten nested objects", () => {
            const nested = {
                user: {
                    profile: {
                        name: "John",
                        age: 30
                    },
                    settings: {
                        theme: "dark"
                    }
                }
            };

            const flatten = (obj: any, prefix = ''): any => {
                return Object.keys(obj).reduce((acc: any, key) => {
                    const pre = prefix.length ? prefix + '.' : '';
                    if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
                        Object.assign(acc, flatten(obj[key], pre + key));
                    } else {
                        acc[pre + key] = obj[key];
                    }
                    return acc;
                }, {});
            };

            const result = flatten(nested);
            expect(result).toHaveProperty("user.profile.name", "John");
            expect(result).toHaveProperty("user.settings.theme", "dark");
        });

        it("should group array of objects by key", () => {
            const items = [
                { category: "A", value: 1 },
                { category: "B", value: 2 },
                { category: "A", value: 3 }
            ];

            const groupBy = (arr: any[], key: string) => {
                return arr.reduce((acc, obj) => {
                    const group = obj[key];
                    if (!acc[group]) acc[group] = [];
                    acc[group].push(obj);
                    return acc;
                }, {});
            };

            const result = groupBy(items, "category");
            expect(result.A).toHaveLength(2);
            expect(result.B).toHaveLength(1);
        });
    });

    describe("String transformations", () => {
        it("should convert between naming conventions", () => {
            const camelToSnake = (str: string) => {
                return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
            };

            const snakeToCamel = (str: string) => {
                return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
            };

            expect(camelToSnake("userName")).toBe("user_name");
            expect(snakeToCamel("user_name")).toBe("userName");
        });

        it("should truncate strings with ellipsis", () => {
            const truncate = (str: string, maxLength: number) => {
                if (str.length <= maxLength) return str;
                return str.slice(0, maxLength - 3) + "...";
            };

            expect(truncate("Hello World", 8)).toBe("Hello...");
            expect(truncate("Hi", 10)).toBe("Hi");
        });

        it("should capitalize first letter of each word", () => {
            const titleCase = (str: string) => {
                return str.split(' ')
                    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
                    .join(' ');
            };

            expect(titleCase("hello world")).toBe("Hello World");
            expect(titleCase("HELLO WORLD")).toBe("Hello World");
        });
    });

    describe("Array algorithms", () => {
        it("should find intersection of arrays", () => {
            const intersection = (arr1: number[], arr2: number[]) => {
                return arr1.filter(item => arr2.includes(item));
            };

            expect(intersection([1, 2, 3], [2, 3, 4])).toEqual([2, 3]);
            expect(intersection([1, 2], [3, 4])).toEqual([]);
        });

        it("should find difference between arrays", () => {
            const difference = (arr1: number[], arr2: number[]) => {
                return arr1.filter(item => !arr2.includes(item));
            };

            expect(difference([1, 2, 3], [2, 3, 4])).toEqual([1]);
            expect(difference([1, 2], [1, 2])).toEqual([]);
        });

        it("should find union of arrays", () => {
            const union = (arr1: number[], arr2: number[]) => {
                return [...new Set([...arr1, ...arr2])];
            };

            expect(union([1, 2, 3], [3, 4, 5])).toEqual([1, 2, 3, 4, 5]);
        });

        it("should partition array by predicate", () => {
            const partition = <T,>(arr: T[], predicate: (item: T) => boolean): [T[], T[]] => {
                return arr.reduce(([pass, fail]: [T[], T[]], item) => {
                    return predicate(item) ? [[...pass, item], fail] : [pass, [...fail, item]];
                }, [[], []]);
            };

            const [evens, odds] = partition([1, 2, 3, 4, 5], x => x % 2 === 0);
            expect(evens).toEqual([2, 4]);
            expect(odds).toEqual([1, 3, 5]);
        });
    });

    describe("Date manipulation", () => {
        it("should calculate age from birthdate", () => {
            const calculateAge = (birthDate: Date) => {
                const today = new Date();
                let age = today.getFullYear() - birthDate.getFullYear();
                const monthDiff = today.getMonth() - birthDate.getMonth();

                if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                    age--;
                }

                return age;
            };

            const birthDate = new Date(2000, 0, 1);
            const age = calculateAge(birthDate);
            expect(age).toBeGreaterThan(20);
        });

        it("should format date to readable string", () => {
            const formatDate = (date: Date) => {
                const options: Intl.DateTimeFormatOptions = {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                };
                return date.toLocaleDateString('pt-BR', options);
            };

            const date = new Date(2024, 0, 1);
            const formatted = formatDate(date);
            expect(formatted).toContain("2024");
        });

        it("should calculate days between dates", () => {
            const daysBetween = (date1: Date, date2: Date) => {
                const diffTime = Math.abs(date2.getTime() - date1.getTime());
                return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            };

            const date1 = new Date(2024, 0, 1);
            const date2 = new Date(2024, 0, 8);
            expect(daysBetween(date1, date2)).toBe(7);
        });
    });

    describe("Number utilities", () => {
        it("should clamp number to range", () => {
            const clamp = (num: number, min: number, max: number) => {
                return Math.min(Math.max(num, min), max);
            };

            expect(clamp(5, 0, 10)).toBe(5);
            expect(clamp(-5, 0, 10)).toBe(0);
            expect(clamp(15, 0, 10)).toBe(10);
        });

        it("should generate random integer in range", () => {
            const randomInt = (min: number, max: number) => {
                return Math.floor(Math.random() * (max - min + 1)) + min;
            };

            const random = randomInt(1, 10);
            expect(random).toBeGreaterThanOrEqual(1);
            expect(random).toBeLessThanOrEqual(10);
        });

        it("should calculate percentage", () => {
            const percentage = (value: number, total: number) => {
                return (value / total) * 100;
            };

            expect(percentage(25, 100)).toBe(25);
            expect(percentage(1, 4)).toBe(25);
        });
    });
});

describe("Memoization and Caching", () => {
    it("should memoize expensive calculations", () => {
        let callCount = 0;

        const memoize = <T extends (...args: any[]) => any>(fn: T): T => {
            const cache = new Map();
            return ((...args: any[]) => {
                const key = JSON.stringify(args);
                if (cache.has(key)) {
                    return cache.get(key);
                }
                const result = fn(...args);
                cache.set(key, result);
                return result;
            }) as T;
        };

        const expensiveFunction = (n: number) => {
            callCount++;
            return n * 2;
        };

        const memoized = memoize(expensiveFunction);

        expect(memoized(5)).toBe(10);
        expect(memoized(5)).toBe(10);
        expect(callCount).toBe(1); // Called only once
    });
});

describe("Debounce and Throttle", () => {
    it("should debounce function calls", async () => {
        let callCount = 0;

        const debounce = <T extends (...args: any[]) => any>(fn: T, delay: number): T => {
            let timeoutId: NodeJS.Timeout;
            return ((...args: any[]) => {
                clearTimeout(timeoutId);
                timeoutId = setTimeout(() => fn(...args), delay);
            }) as T;
        };

        const debouncedFn = debounce(() => { callCount++; }, 100);

        debouncedFn();
        debouncedFn();
        debouncedFn();

        expect(callCount).toBe(0); // Not called yet

        await new Promise(resolve => setTimeout(resolve, 150));

        expect(callCount).toBe(1); // Called only once after delay
    });
});
