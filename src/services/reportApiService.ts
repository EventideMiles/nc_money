import axios from '@nextcloud/axios';
import { generateUrl } from '@nextcloud/router';

let reportApiService: ReportApiService | null = null;

export const useReportApiService = (): ReportApiService => {
  if (!reportApiService) reportApiService = new ReportApiService();
  return reportApiService;
};

class ReportApiService {
  public async getLedgerCsv(
    bookId: number,
    from: string,
    to: string
  ): Promise<Blob> {
    const response = await axios.get<Blob>(
      generateUrl(`apps/money/books/${bookId}/ledger.csv`),
      {
        params: { from, to },
        responseType: 'blob'
      }
    );

    return response.data;
  }
}
