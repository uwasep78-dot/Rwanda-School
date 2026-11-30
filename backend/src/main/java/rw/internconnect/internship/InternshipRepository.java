package rw.internconnect.internship;
import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;
public interface InternshipRepository extends MongoRepository<Internship,String> {
    List<Internship> findByStatusOrderByCreatedAtDesc(String status);
    List<Internship> findByCompanySupervisorEmailOrderByCreatedAtDesc(String email);
}
