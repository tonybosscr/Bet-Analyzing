import { Transaction } from '../types';

const DB_NAME = 'FootballTradingEngineDB';
const DB_VERSION = 1;

export class DB {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void>;

  constructor() {
    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = request.result;
        if (!db.objectStoreNames.contains('transaction_ledger')) {
          const store = db.createObjectStore('transaction_ledger', { keyPath: 'id' });
          store.createIndex('timestamp', 'dateTime');
          store.createIndex('bookmaker', 'bookmaker');
        }
        if (!db.objectStoreNames.contains('historical_fixtures')) {
            db.createObjectStore('historical_fixtures', { keyPath: 'fixture_id' });
        }
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onerror = () => {
        console.error("IndexedDB error:", request.error);
        reject(request.error);
      };
    });
  }

  async getTransactions(): Promise<Transaction[]> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction('transaction_ledger', 'readonly');
      const store = transaction.objectStore('transaction_ledger');
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async saveTransaction(txn: Transaction): Promise<void> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction('transaction_ledger', 'readwrite');
      const store = transaction.objectStore('transaction_ledger');
      const request = store.put(txn);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async deleteTransaction(id: string): Promise<void> {
    await this.initPromise;
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction('transaction_ledger', 'readwrite');
      const store = transaction.objectStore('transaction_ledger');
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

export const appDb = new DB();
