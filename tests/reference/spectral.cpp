// Test executable only. Mirror SpectralClusteringDlg::Run on standardized
// fields with unit weights, seeded KMeans++ and Euclidean distances.
#include <wx/wx.h>
#include <fstream>
#include <iostream>
#include <iomanip>
#include "GdaConst.h"
#include "GenUtils.h"
#include "Algorithms/cluster.h"
#include "Algorithms/spectral.h"

extern "C" int spectral_reference(int argc, char **argv) {
    wxLog::EnableLogging(false);
    std::ifstream source(argv[1]);
    int n, cols, k, neighbors, starts, iters, seed;
    std::string affinity;
    double sigma;
    source >> n >> cols >> k >> affinity >> neighbors >> sigma >> starts >> iters >> seed;
    std::vector<std::vector<double>> x(cols, std::vector<double>(n));
    for (int i = 0; i < n; ++i)
        for (auto &col : x) source >> col[i];
    if (!source) return 1;
    for (auto &col : x) if (!GenUtils::StandardizeData(col)) return 2;
    std::vector<std::vector<double>> rows(n, std::vector<double>(cols));
    std::vector<double*> data;
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < cols; ++j) rows[i][j] = x[j][i];
        data.push_back(rows[i].data());
    }
    GdaConst::gda_user_seed = seed;
    GdaConst::use_gda_user_seed = true;
    setrandomstate(seed);
    resetrandom();
    Spectral solver;
    solver.set_data(data.data(), n, cols);
    solver.set_centers(k);
    bool gaussian = affinity == "gaussian";
    if (gaussian) {
        solver.set_kernel(0);
        solver.set_sigma(sigma);
    } else solver.set_knn(neighbors, affinity == "mutual");
    solver.set_kmeans_dist('e');
    solver.set_kmeans_method('b');
    solver.set_kmeans_npass(starts);
    solver.set_kmeans_maxiter(iters);
    solver.cluster(gaussian ? 0 : 1);
    auto groups = solver.get_assignments();
    std::vector<std::vector<int>> cluster_ids(k);
    for(int i=0; i<n; ++i) cluster_ids.at(groups.at(i)-1).push_back(i);
    std::sort(cluster_ids.begin(), cluster_ids.end(), GenUtils::less_vectors);
    for(int j=0; j<k; ++j) for(int i : cluster_ids[j]) groups[i] = j+1;
    const auto &z = solver.eigenvectors;
    MatrixXd means = MatrixXd::Zero(k, k);
    std::vector<int> counts(k);
    std::cout << std::setprecision(17) << "labels";
    for (int i = 0; i < n; ++i) {
        int g = groups.at(i) - 1;
        ++counts.at(g);
        means.row(g) += z.row(i);
        std::cout << ' ' << g + 1;
    }
    for (int j = 0; j < k; ++j) means.row(j) /= counts[j];
    double within = 0;
    for (int i = 0; i < n; ++i) within += (z.row(i) - means.row(groups[i] - 1)).squaredNorm();
    // Solver leaves the negative normalized Laplacian in K. Independently
    // diagonalize it to check the same spectrum without private state access.
    SelfAdjointEigenSolver<MatrixXd> eig(solver.K, EigenvaluesOnly);
    if (eig.info() != Success) return 3;
    std::cout << "\nwithin " << within << "\neigenvalues";
    for (int j = 0; j < k; ++j) std::cout << ' ' << -eig.eigenvalues()(n - j - 1);
    std::cout << std::endl;
    return 0;
}
